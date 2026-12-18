"""FastAPI Backend for the Personal Autonomous AI Agent (Neural Self-Evolving OS)."""

from __future__ import annotations

import json
import os
import re
from typing import Any, Dict, List, Optional
from io import BytesIO

from fastapi import FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from agents import custom_plugins
from agents.browser_agent import browse_webpage, fill_form_on_webpage, list_browser_sessions, web_search
from agents.career_ai_agent import analyze_job_vs_resume, build_profile_from_resume, connect_organization_autopilot, inspect_public_url, run_career_ai_agent, score_resume_ats
from agents.code_studio import list_workspace_files, run_python_sandbox
from agents.discovery_sources import find_company_referrers, run_public_job_hunt
from agents.email_sender import send_ready_email
from agents.resume_matcher import (
    build_tailored_application_email,
    build_tailored_referral_message,
    extract_structured_profile_from_resume,
    parse_resume_evidence,
)
from agents.skills_engine import (
    create_skill,
    delete_knowledge,
    delete_skill,
    learn_from_content,
    list_knowledge,
    list_skills,
    toggle_skill,
)
from agents.file_context import (
    add_authorized_folder,
    browse_local_folder,
    delete_document,
    list_authorized_folders,
    list_documents,
    read_local_file,
    remove_authorized_folder,
    save_pasted_context,
    save_uploaded_file,
)
from agents.job_hunter import (
    _get_active_resume,
    add_job,
    generate_apply_draft,
    generate_referral_draft,
    get_hidden_job_radar,
    get_job_profile,
    list_jobs,
    list_referrals,
    update_job_profile,
    update_job_status,
    update_referral_status,
)
from agents.orchestrator import (
    AGENTS_REGISTRY,
    PERMISSION_LEVELS,
    _query_neural_brain,
    _split_thinking_block,
    get_autonomy_mode,
    handle_user_command,
)
from agents.self_evolve import (
    apply_evolution,
    list_evolutions,
    propose_evolution,
    run_auto_heal,
    run_diagnostics,
)
from database import SCREENSHOTS_DIR, get_db, init_db, rows_to_dicts, utc_now
from agents.durable_runner import DurableTaskRunner, SupabaseTaskRunStore
from agents.task_planner import build_job_search_plan, plan_to_dict
from agents.multi_agent_runtime import agent_catalog, execute_plan
from integrations.hopin_public import fetch_market_report, HopinSourceError
from cloud_storage import (
    CloudQuotaExceeded,
    CloudStorageNotConfigured,
    create_cloud_data_store,
    create_cloud_services,
    reset_request_access_token,
    set_request_access_token,
)

app = FastAPI(
    title="Personal Autonomous AI Agent — Neural OS API",
    version="0.3.0",
    description="Self-Evolving Local AI Assistant with File Context, Playwright Browser Automation, and Auto-Heal Diagnostics.",
)

_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "*").split(",")
    if origin.strip()
] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _cloud_token_context_middleware(request: Request, call_next):
    ctx_tok = set_request_access_token(None)
    try:
        return await call_next(request)
    finally:
        reset_request_access_token(ctx_tok)


# Mount hot-pluggable self-evolved features router
app.include_router(custom_plugins.router)


def _is_cloud_configured() -> bool:
    return bool(os.getenv("SUPABASE_URL", "").strip())


def _require_local_mode_only() -> None:
    if _is_cloud_configured():
        raise HTTPException(
            status_code=403,
            detail="Local SQLite and filesystem endpoints are disabled in public cloud mode.",
        )


def _should_run_inline_serverless(wait_for_completion: bool = False) -> bool:
    return bool(wait_for_completion or os.getenv("VERCEL") == "1")


@app.on_event("startup")
def on_startup() -> None:
    if not _is_cloud_configured():
        init_db()


# ---------- Request Models ----------


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=8000)
    thinking_mode: str = Field(default="deep", pattern="^(fast|deep)$")
    skill_slug: str = Field(default="", max_length=80)


class JobCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    company: str = Field(..., min_length=1, max_length=200)
    location: str = Field(default="Worldwide / Remote", max_length=200)
    source: str = Field(default="LinkedIn Post (Hidden)", max_length=100)
    sponsorship_note: str = Field(default="Verify work authorization / remote policy", max_length=200)
    notes: str = Field(default="", max_length=2000)


class JobProfileUpdateRequest(BaseModel):
    candidate_name: str = ""
    candidate_email: str = ""
    target_role: str = "Any Role"
    target_location: str = "India & Worldwide / Remote"
    india_priority: bool = True
    followed_companies: str = ""
    college: str = ""
    skills_summary: str = ""
    salary: str = "Negotiable"
    work_authorization: str = "Open to India, remote, or visa-sponsored roles"
    availability: str = "Immediate"


class JobStatusRequest(BaseModel):
    status: str
    notes: str = ""


class ApplyDraftRequest(BaseModel):
    recipient_email: str = ""
    mark_applied: bool = False


class ReferralDraftRequest(BaseModel):
    referrer_name: str = "Hiring Team"
    referrer_email: str = ""
    post_context: str = ""


class ReferralStatusRequest(BaseModel):
    status: str


class ModeUpdateRequest(BaseModel):
    mode: str


class MemoryCreateRequest(BaseModel):
    category: str = Field(default="general", min_length=1, max_length=60)
    key_name: str = Field(..., min_length=1, max_length=120)
    value: str = Field(..., min_length=1, max_length=1000)


class ContextPasteRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1, max_length=80000)
    is_resume: bool = False


class AuthorizeFolderRequest(BaseModel):
    folder_path: str = Field(..., min_length=1, max_length=500)
    label: str = Field(default="", max_length=120)


class ReadLocalFileRequest(BaseModel):
    file_path: str = Field(..., min_length=1, max_length=1000)
    ingest_to_context: bool = False


class BrowseRequest(BaseModel):
    url: str = Field(..., min_length=3, max_length=1000)


class WebSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    max_results: int = Field(default=6, ge=1, le=12)


class AskPageRequest(BaseModel):
    url: str = Field(..., min_length=3, max_length=1000)
    question: str = Field(..., min_length=1, max_length=2000)
    page_text: str = Field(default="", max_length=20000)


class FillFormRequest(BaseModel):
    url: str = Field(..., min_length=3, max_length=1000)
    field_values: Dict[str, str]
    submit: bool = False
    confirm_level3: bool = False


class SkillCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(..., min_length=3, max_length=500)
    system_prompt: str = Field(..., min_length=5, max_length=4000)
    category: str = Field(default="Custom", max_length=60)


class LearnRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    content: str = Field(..., min_length=5, max_length=30000)
    source_type: str = Field(default="web", max_length=40)
    source_ref: str = Field(default="", max_length=500)
    auto_build_skill: bool = False


class CodeRunRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=25000)
    filename: str = Field(default="", max_length=120)


class EvolvePromptRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=2000)


class LlmSettingsRequest(BaseModel):
    llm_mode: str = Field(default="ollama", pattern="^(auto|ollama|gemini)$")
    ollama_model: str = Field(default="", max_length=120)
    gemini_model: str = Field(default="", max_length=120)
    gemini_api_key: str = Field(default="", max_length=300)


# ---------- Core Endpoints ----------


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    if _is_cloud_configured():
        return {
            "status": "online",
            "mode": "cloud",
            "phase": "Neural OS v0.3 — Public Cloud Ready",
            "database": "supabase (cloud)",
        }
    with get_db() as conn:
        msg_count = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        task_count = conn.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        job_count = conn.execute("SELECT COUNT(*) FROM job_applications").fetchone()[0]
        doc_count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
        evo_count = conn.execute("SELECT COUNT(*) FROM evolutions").fetchone()[0]
    return {
        "status": "online",
        "mode": "local",
        "phase": "Neural OS v0.3 — Self-Evolving & Auto-Heal Ready",
        "autonomy_mode": get_autonomy_mode(),
        "database": "sqlite (connected)",
        "counts": {
            "messages": msg_count,
            "tasks": task_count,
            "jobs": job_count,
            "documents": doc_count,
            "evolutions": evo_count,
        },
    }


@app.get("/api/messages")
def get_messages() -> Dict[str, Any]:
    _require_local_mode_only()
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM messages ORDER BY id ASC").fetchall()
    return {"messages": rows_to_dicts(rows)}


@app.post("/api/chat")
async def post_chat(payload: ChatRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    return await handle_user_command(
        payload.message,
        thinking_mode=payload.thinking_mode,
        skill_slug=payload.skill_slug,
    )


@app.get("/api/tasks")
def get_tasks() -> Dict[str, Any]:
    _require_local_mode_only()
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC LIMIT 50").fetchall()
    return {"tasks": rows_to_dicts(rows)}


@app.get("/api/agents")
def get_agents() -> Dict[str, Any]:
    return {"agents": agent_catalog(), "legacy_registry": AGENTS_REGISTRY}


class AgentPlanExecuteRequest(BaseModel):
    plan: Dict[str, Any]
    approved_steps: List[str] = Field(default_factory=list)
    wait_for_completion: bool = False


class AgentRunRecoverRequest(BaseModel):
    approved_steps: List[str] = Field(default_factory=list)
    wait_for_completion: bool = False


_cloud_data_store = None
_durable_runner_instance: Optional[DurableTaskRunner] = None


def _get_cloud_data_store():
    global _cloud_data_store
    if _cloud_data_store is None:
        try:
            _cloud_data_store = create_cloud_data_store()
        except CloudStorageNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
    return _cloud_data_store


def _authenticated_cloud_data(authorization: str):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="A Supabase bearer token is required")
    token = authorization.split(" ", 1)[1].strip()
    data = _get_cloud_data_store()
    try:
        user = data.authenticate(token)
        if isinstance(user, dict):
            user.setdefault("access_token", token)
            set_request_access_token(user.get("access_token"))
        return data, user
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired cloud session") from exc


def _get_durable_runner(data_store) -> DurableTaskRunner:
    global _durable_runner_instance
    if _durable_runner_instance is None:
        _durable_runner_instance = DurableTaskRunner(SupabaseTaskRunStore(data_store))
    return _durable_runner_instance


@app.post("/api/agents/execute-plan")
async def execute_agent_plan(
    payload: AgentPlanExecuteRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Execute a DAG and persist its run and step outcomes to the authenticated cloud account."""
    data, user = _authenticated_cloud_data(authorization)
    user_id = user["id"]
    try:
        result = await execute_plan(payload.plan, approved_steps=payload.approved_steps)
        plan = result["plan"]
        run = data.insert_owned(
            "task_runs", user_id,
            {
                "objective": result["objective"],
                "status": result["status"],
                "plan_json": plan,
                "result_json": {
                    "completed_steps": result["completed_steps"],
                    "total_steps": result["total_steps"],
                    "elapsed_ms": result["elapsed_ms"],
                },
            },
        )
        persisted_steps = []
        status_map = {
            "completed": "succeeded",
            "failed": "failed",
            "blocked": "skipped",
            "unavailable": "skipped",
            "rejected": "skipped",
            "approval_required": "waiting_approval",
        }
        plan_steps = {step["step_id"]: step for step in plan["steps"]}
        for step_key, state in result["steps"].items():
            definition = plan_steps[step_key]
            row = data.insert_owned(
                "task_steps", user_id,
                {
                    "run_id": run["id"],
                    "step_key": step_key,
                    "agent_key": definition["agent"],
                    "action_key": definition["action"],
                    "status": status_map.get(state["status"], "failed"),
                    "dependencies": definition["depends_on"],
                    "input_json": definition["inputs"],
                    "output_json": state.get("result", {}),
                    "error_text": state.get("error"),
                },
            )
            persisted_steps.append(row["id"])
        data.insert_owned(
            "activity_events", user_id,
            {
                "run_id": run["id"],
                "event_type": "agent_run_finished",
                "payload": {
                    "status": result["status"],
                    "completed_steps": result["completed_steps"],
                    "total_steps": result["total_steps"],
                },
            },
        )
        return {
            **result,
            "run_id": run["id"],
            "persisted_step_count": len(persisted_steps),
            "persistence": "supabase",
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Agent execution or cloud persistence failed") from exc


@app.post("/api/agents/runs")
async def start_durable_agent_run(
    payload: AgentPlanExecuteRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Start a durable background DAG run with live progress, cancellation, and checkpoint recovery."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        snapshot = await runner.start_run(user["id"], payload.plan, approved_steps=payload.approved_steps)
        if _should_run_inline_serverless(payload.wait_for_completion):
            await runner.wait_for_run(snapshot["run"]["id"], timeout=50.0)
            snapshot = runner.get_run_snapshot(user["id"], snapshot["run"]["id"])
        return {**snapshot, "persistence": "supabase"}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/agents/runs")
def list_agent_runs(
    authorization: str = Header(default=""),
    limit: int = Query(default=25, ge=1, le=100),
) -> Dict[str, Any]:
    """Return only the authenticated user's persisted agent run history."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        runs = runner.store.list_runs(user["id"], limit)
        return {"runs": runs, "count": len(runs), "persistence": "supabase"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not load cloud task history") from exc


@app.get("/api/agents/runs/{run_id}")
def get_durable_agent_run(
    run_id: str,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Inspect live progress, steps, and activity events for one durable run."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        return {**runner.get_run_snapshot(user["id"], run_id), "persistence": "supabase"}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/agents/runs/{run_id}/stream")
async def stream_durable_agent_run(
    run_id: str,
    authorization: str = Header(default=""),
):
    """Stream live SSE progress events for a durable task run."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        runner.get_run_snapshot(user["id"], run_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    async def event_generator():
        async for event in runner.stream_events(user["id"], run_id):
            yield f"event: {event.get('event_type', 'update')}\ndata: {json.dumps(event)}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.post("/api/agents/runs/{run_id}/cancel")
async def cancel_durable_agent_run(
    run_id: str,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Cancel a running or queued durable task run cleanly."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        snapshot = await runner.cancel_run(user["id"], run_id)
        return {**snapshot, "persistence": "supabase"}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/agents/runs/{run_id}/recover")
async def recover_durable_agent_run(
    run_id: str,
    payload: AgentRunRecoverRequest = AgentRunRecoverRequest(),
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Recover a failed, cancelled, or approval-paused run from its last succeeded checkpoint."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        snapshot = await runner.recover_run(user["id"], run_id, approved_steps=payload.approved_steps)
        if _should_run_inline_serverless(payload.wait_for_completion):
            await runner.wait_for_run(run_id, timeout=50.0)
            snapshot = runner.get_run_snapshot(user["id"], run_id)
        return {**snapshot, "persistence": "supabase"}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))


# ---------- Neural Self-Evolution & Auto-Heal Endpoints ----------


def _require_local_or_cloud_auth(authorization: Any, allow_in_cloud: bool = True) -> None:
    auth_header = authorization if isinstance(authorization, str) else ""
    if _is_cloud_configured():
        if not allow_in_cloud and os.getenv("NEURAL_ALLOW_REMOTE_CODE_EXEC", "").strip().lower() != "true":
            raise HTTPException(
                status_code=403,
                detail="Host code execution / self-modification is disabled in cloud mode.",
            )
        _authenticated_cloud_data(auth_header)


@app.get("/api/evolve/diagnostics")
def get_diagnostics() -> Dict[str, Any]:
    _require_local_mode_only()
    return run_diagnostics()


@app.post("/api/evolve/heal")
def post_auto_heal(authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization, allow_in_cloud=False)
    return run_auto_heal()


@app.get("/api/evolve/list")
def get_evolutions(authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    return {"evolutions": list_evolutions()}


@app.post("/api/evolve/propose")
def post_propose_evolution(payload: EvolvePromptRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization, allow_in_cloud=False)
    try:
        return {"evolution": propose_evolution(payload.prompt)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/evolve/apply/{evo_id}")
def post_apply_evolution(evo_id: int, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization, allow_in_cloud=False)
    try:
        return apply_evolution(evo_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))




# ---------- Cloud-only File Storage API ----------

_cloud_services = None


def _cloud_runtime():
    global _cloud_services
    if _cloud_services is None:
        try:
            _cloud_services = create_cloud_services()
        except CloudStorageNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc))
    return _cloud_services


def _cloud_user(authorization: Optional[str]) -> Dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Supabase sign-in is required")
    token = authorization.split(" ", 1)[1].strip()
    try:
        user = _cloud_runtime().data.authenticate(token)
        if isinstance(user, dict):
            user.setdefault("access_token", token)
            set_request_access_token(user.get("access_token"))
        return user
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired cloud session")


def _extract_uploaded_text(filename: str, content: bytes) -> str:
    """Extract supported document text in memory; never writes the upload to disk."""
    lower = filename.lower()
    try:
        if lower.endswith(".pdf"):
            from pypdf import PdfReader
            reader = PdfReader(BytesIO(content))
            return "\n\n".join((page.extract_text() or "").strip() for page in reader.pages)[:80000]
        if lower.endswith(".docx"):
            import docx
            document = docx.Document(BytesIO(content))
            return "\n".join(p.text.strip() for p in document.paragraphs if p.text.strip())[:80000]
        if lower.endswith((".txt", ".md", ".csv", ".json", ".py", ".js", ".jsx", ".html", ".css")):
            return content[:120000].decode("utf-8", errors="replace")[:80000]
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not parse uploaded document: {exc}")
    return ""


@app.get("/api/cloud/public-config")
def cloud_public_config() -> Dict[str, Any]:
    """Return non-secret public Supabase URL + anon key so any frontend host can initialize auth dynamically."""
    url = os.getenv("SUPABASE_URL", "").strip()
    anon = os.getenv("SUPABASE_ANON_KEY", "").strip()
    configured = bool(url and anon)
    return {
        "configured": configured,
        "supabase_url": url if configured else "",
        "supabase_anon_key": anon if configured else "",
    }


@app.get("/api/cloud/status")
def cloud_storage_status() -> Dict[str, Any]:
    try:
        services = _cloud_runtime()
        obj_label = (
            "Supabase Storage"
            if services.config.storage_provider == "supabase"
            else "Cloudflare R2"
        )
        return {
            "configured": True,
            "database": "Supabase",
            "object_storage": obj_label,
            "persistent_user_data_location": "cloud",
            "local_persistent_user_storage": False,
            "max_upload_bytes": services.config.max_upload_bytes,
            "per_user_storage_bytes": services.config.per_user_storage_bytes,
            "total_storage_budget_bytes": services.config.total_storage_budget_bytes,
        }
    except HTTPException as exc:
        return {
            "configured": False,
            "persistent_user_data_location": "not_configured",
            "local_persistent_user_storage": False,
            "detail": exc.detail,
        }


@app.get("/api/cloud/files")
def cloud_list_files(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    user = _cloud_user(authorization)
    return {"documents": _cloud_runtime().list_documents(user["id"], access_token=user.get("access_token"))}


@app.post("/api/cloud/files/upload")
async def cloud_upload_file(
    file: UploadFile = File(...),
    doc_type: str = Form("context"),
    is_resume: bool = Form(False),
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    user = _cloud_user(authorization)
    services = _cloud_runtime()
    content = await file.read(services.config.max_upload_bytes + 1)
    if len(content) > services.config.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Upload exceeds configured file limit")
    filename = file.filename or "upload.bin"
    extracted = _extract_uploaded_text(filename, content)
    is_candidate_resume = is_resume or "resume" in filename.lower() or "cv" in filename.lower()
    try:
        document = services.upload_document(
            user_id=user["id"],
            filename=filename,
            content=content,
            content_type=file.content_type or "application/octet-stream",
            document_type=doc_type,
            is_resume=is_candidate_resume,
            extracted_text=extracted,
            access_token=user.get("access_token"),
        )
        return {"document": document, "storage": "cloud"}
    except CloudQuotaExceeded as exc:
        raise HTTPException(status_code=413, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Cloud upload failed: {exc}")


@app.get("/api/cloud/files/{document_id}/download")
def cloud_download_file(
    document_id: str,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    user = _cloud_user(authorization)
    services = _cloud_runtime()
    token = user.get("access_token")
    document = services.data.get_owned("documents", user["id"], document_id, access_token=token)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return {
        "download_url": services.objects.create_download_url(document["object_key"], access_token=token),
        "expires_in_seconds": 300,
    }


@app.delete("/api/cloud/files/{document_id}")
def cloud_delete_file(
    document_id: str,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    user = _cloud_user(authorization)
    deleted = _cloud_runtime().delete_document(user["id"], document_id, access_token=user.get("access_token"))
    if not deleted:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"deleted": True, "storage": "cloud"}


# ---------- Cloud Persistence API (Profile, Chat, Memory, Jobs, Knowledge) ----------


class CloudProfileUpdateRequest(BaseModel):
    display_name: str = Field(default="", max_length=160)
    profile_json: Dict[str, Any] = Field(default_factory=dict)


class CloudConversationCreateRequest(BaseModel):
    title: str = Field(default="New conversation", min_length=1, max_length=200)


class CloudMessageCreateRequest(BaseModel):
    role: str = Field(default="user", pattern="^(user|assistant|system|agent)$")
    content: str = Field(..., min_length=1, max_length=20000)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class CloudMemoryCreateRequest(BaseModel):
    category: str = Field(default="general", min_length=1, max_length=60)
    memory_key: str = Field(..., min_length=1, max_length=120)
    memory_value: Any
    source_ref: Optional[str] = None
    confidence: Optional[float] = None


class CloudJobCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    company: str = Field(..., min_length=1, max_length=200)
    location: str = Field(default="Any location", max_length=200)
    source_url: Optional[str] = None
    status: str = Field(default="saved", max_length=40)
    match_score: Optional[int] = Field(default=None, ge=0, le=100)
    eligibility: str = Field(default="review_required", max_length=40)
    details: Dict[str, Any] = Field(default_factory=dict)


class CloudJobUpdateRequest(BaseModel):
    status: Optional[str] = Field(default=None, max_length=40)
    match_score: Optional[int] = Field(default=None, ge=0, le=100)
    eligibility: Optional[str] = Field(default=None, max_length=40)
    details: Optional[Dict[str, Any]] = None


class CloudKnowledgeCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    source_type: str = Field(default="user", max_length=40)
    source_ref: Optional[str] = None
    content_text: str = Field(default="", max_length=80000)
    metadata: Dict[str, Any] = Field(default_factory=dict)


@app.get("/api/cloud/profile")
def cloud_get_profile(authorization: str = Header(default="")) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    profile = data.get_profile(user["id"])
    return {"profile": profile, "user": user, "persistence": "supabase"}


@app.put("/api/cloud/profile")
def cloud_put_profile(
    payload: CloudProfileUpdateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    profile = data.upsert_profile(
        user["id"],
        {"display_name": payload.display_name, "profile_json": payload.profile_json},
    )
    return {"profile": profile, "persistence": "supabase"}


@app.get("/api/cloud/conversations")
def cloud_list_conversations(
    authorization: str = Header(default=""),
    limit: int = Query(default=50, ge=1, le=200),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    return {"conversations": data.list_owned("conversations", user["id"], limit=limit), "persistence": "supabase"}


@app.post("/api/cloud/conversations")
def cloud_create_conversation(
    payload: CloudConversationCreateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    conv = data.insert_owned("conversations", user["id"], {"title": payload.title})
    return {"conversation": conv, "persistence": "supabase"}


@app.get("/api/cloud/conversations/{conversation_id}/messages")
def cloud_list_messages(
    conversation_id: str,
    authorization: str = Header(default=""),
    limit: int = Query(default=100, ge=1, le=500),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    conv = data.get_owned("conversations", user["id"], conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    msgs = data.list_owned(
        "messages", user["id"], limit=limit, order_by="created_at", desc=False, filters={"conversation_id": conversation_id}
    )
    return {"conversation": conv, "messages": msgs, "persistence": "supabase"}


@app.post("/api/cloud/conversations/{conversation_id}/messages")
def cloud_create_message(
    conversation_id: str,
    payload: CloudMessageCreateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    conv = data.get_owned("conversations", user["id"], conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    msg = data.insert_owned(
        "messages",
        user["id"],
        {
            "conversation_id": conversation_id,
            "role": payload.role,
            "content": payload.content,
            "metadata": payload.metadata,
        },
    )
    return {"message": msg, "persistence": "supabase"}


@app.get("/api/cloud/memory")
def cloud_list_memory(
    authorization: str = Header(default=""),
    limit: int = Query(default=100, ge=1, le=500),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    return {"memories": data.list_owned("memories", user["id"], limit=limit), "persistence": "supabase"}


@app.post("/api/cloud/memory")
def cloud_upsert_memory(
    payload: CloudMemoryCreateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    mem = data.upsert_memory(
        user["id"],
        category=payload.category,
        memory_key=payload.memory_key,
        memory_value=payload.memory_value,
        source_ref=payload.source_ref,
        confidence=payload.confidence,
    )
    return {"memory": mem, "persistence": "supabase"}


@app.delete("/api/cloud/memory/{memory_id}")
def cloud_delete_memory(
    memory_id: str,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    existing = data.get_owned("memories", user["id"], memory_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Memory item not found")
    data.delete_owned("memories", user["id"], memory_id)
    return {"deleted": True, "id": memory_id, "persistence": "supabase"}


@app.get("/api/cloud/jobs")
def cloud_list_jobs(
    authorization: str = Header(default=""),
    limit: int = Query(default=100, ge=1, le=500),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    return {"jobs": data.list_owned("job_applications", user["id"], limit=limit), "persistence": "supabase"}


@app.post("/api/cloud/jobs")
def cloud_create_job(
    payload: CloudJobCreateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    job = data.insert_owned("job_applications", user["id"], payload.model_dump())
    return {"job": job, "persistence": "supabase"}


@app.patch("/api/cloud/jobs/{job_id}")
def cloud_update_job(
    job_id: str,
    payload: CloudJobUpdateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")
    try:
        job = data.update_owned("job_applications", user["id"], job_id, updates)
        return {"job": job, "persistence": "supabase"}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.delete("/api/cloud/jobs/{job_id}")
def cloud_delete_job(
    job_id: str,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    existing = data.get_owned("job_applications", user["id"], job_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Job record not found")
    data.delete_owned("job_applications", user["id"], job_id)
    return {"deleted": True, "id": job_id, "persistence": "supabase"}


@app.get("/api/cloud/knowledge")
def cloud_list_knowledge(
    authorization: str = Header(default=""),
    limit: int = Query(default=100, ge=1, le=500),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    return {"knowledge": data.list_owned("knowledge_items", user["id"], limit=limit), "persistence": "supabase"}


@app.post("/api/cloud/knowledge")
def cloud_create_knowledge(
    payload: CloudKnowledgeCreateRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    item = data.insert_owned("knowledge_items", user["id"], payload.model_dump())
    return {"knowledge": item, "persistence": "supabase"}


@app.delete("/api/cloud/knowledge/{item_id}")
def cloud_delete_knowledge(
    item_id: str,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    data, user = _authenticated_cloud_data(authorization)
    existing = data.get_owned("knowledge_items", user["id"], item_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    data.delete_owned("knowledge_items", user["id"], item_id)
    return {"deleted": True, "id": item_id, "persistence": "supabase"}


# ---------- File Upload & Pasted Context Endpoints ----------


@app.get("/api/files")
def get_files() -> Dict[str, Any]:
    _require_local_mode_only()
    return {"documents": list_documents()}


@app.post("/api/files/upload")
async def upload_file(
    file: UploadFile = File(...),
    doc_type: str = Form("context"),
    is_resume: bool = Form(False),
) -> Dict[str, Any]:
    _require_local_mode_only()
    content = await file.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 15 MB).")
    doc = save_uploaded_file(
        filename=file.filename or "upload.txt",
        content_bytes=content,
        doc_type=doc_type,
        is_resume=is_resume,
    )
    return {"document": doc}


@app.post("/api/files/context")
def paste_context(payload: ContextPasteRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    doc = save_pasted_context(
        title=payload.title,
        content=payload.content,
        is_resume=payload.is_resume,
    )
    return {"document": doc}


@app.delete("/api/files/{doc_id}")
def remove_file(doc_id: int) -> Dict[str, Any]:
    _require_local_mode_only()
    if not delete_document(doc_id):
        raise HTTPException(status_code=404, detail="Document not found")
    return {"deleted": True, "id": doc_id}


# ---------- Authorized Local Computer File Endpoints ----------


@app.get("/api/local-files/folders")
def get_authorized_folders() -> Dict[str, Any]:
    _require_local_mode_only()
    return {"folders": list_authorized_folders()}


@app.post("/api/local-files/folders")
def authorize_folder(payload: AuthorizeFolderRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        folder = add_authorized_folder(payload.folder_path, payload.label)
        return {"folder": folder}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.delete("/api/local-files/folders/{folder_id}")
def revoke_folder(folder_id: int) -> Dict[str, Any]:
    _require_local_mode_only()
    if not remove_authorized_folder(folder_id):
        raise HTTPException(status_code=404, detail="Authorized folder not found")
    return {"revoked": True, "id": folder_id}


@app.get("/api/local-files/browse")
def browse_local(path: str = Query(..., min_length=1)) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        return browse_local_folder(path)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/local-files/read")
def read_local(payload: ReadLocalFileRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        return read_local_file(payload.file_path, payload.ingest_to_context)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# ---------- Intelligent Browser Agent Endpoints ----------


@app.get("/api/browser/sessions")
def get_browser_sessions() -> Dict[str, Any]:
    _require_local_mode_only()
    return {"sessions": list_browser_sessions()}


@app.post("/api/browser/browse")
async def browser_browse(payload: BrowseRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    try:
        return await browse_webpage(payload.url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Browser error: {exc}")


@app.post("/api/browser/fill-form")
async def browser_fill_form(payload: FillFormRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    try:
        return await fill_form_on_webpage(
            raw_url=payload.url,
            field_values=payload.field_values,
            submit=payload.submit,
            confirm_level3=payload.confirm_level3,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Form automation error: {exc}")


@app.get("/api/browser/screenshot/{filename}")
def get_browser_screenshot(filename: str) -> FileResponse:
    _require_local_mode_only()
    safe = os.path.basename(filename)
    full_path = os.path.join(SCREENSHOTS_DIR, safe)
    if not os.path.isfile(full_path):
        raise HTTPException(status_code=404, detail="Screenshot not found")
    return FileResponse(full_path, media_type="image/png")


@app.post("/api/browser/search")
def api_web_search(payload: WebSearchRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    try:
        return web_search(payload.query, payload.max_results)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/browser/ask")
def api_ask_page(payload: AskPageRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    prompt = f"Based on the webpage ({payload.url}), answer: {payload.question}"
    llm_res, provider = _query_neural_brain(
        prompt,
        skill_slug="comet-web-researcher",
        thinking_mode="fast",
        extra_context=payload.page_text[:10000],
        include_local_context=not _is_cloud_configured(),
    )
    if llm_res:
        _, clean = _split_thinking_block(llm_res["reply"])
        return {"answer": clean, "provider": f"{provider} ({llm_res['model']})"}
    snippet = payload.page_text.strip()[:900]
    return {
        "answer": f"Page Copilot Summary for {payload.url}:\n\n{snippet}...\n\n(Connect Gemini API or Ollama for deeper Q&A on this page.)",
        "provider": "Deterministic Extractor",
    }


# ---------- Opus Skills & Autonomous Learning Endpoints ----------


@app.get("/api/skills")
def api_list_skills() -> Dict[str, Any]:
    _require_local_mode_only()
    return {"skills": list_skills()}


@app.post("/api/skills")
def api_create_skill(payload: SkillCreateRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    return {
        "skill": create_skill(
            name=payload.name,
            description=payload.description,
            system_prompt=payload.system_prompt,
            category=payload.category,
            source="user",
        )
    }


@app.patch("/api/skills/{skill_id}/toggle")
def api_toggle_skill(skill_id: int) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        return {"skill": toggle_skill(skill_id)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.delete("/api/skills/{skill_id}")
def api_delete_skill(skill_id: int) -> Dict[str, Any]:
    _require_local_mode_only()
    if not delete_skill(skill_id):
        raise HTTPException(status_code=404, detail="Custom skill not found or built-in skill cannot be deleted")
    return {"deleted": True, "id": skill_id}


@app.get("/api/knowledge")
def api_list_knowledge() -> Dict[str, Any]:
    _require_local_mode_only()
    return {"knowledge": list_knowledge()}


@app.post("/api/knowledge/learn")
def api_learn_knowledge(payload: LearnRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    return learn_from_content(
        title=payload.title,
        content=payload.content,
        source_type=payload.source_type,
        source_ref=payload.source_ref,
        auto_build_skill=payload.auto_build_skill,
    )


@app.delete("/api/knowledge/{item_id}")
def api_delete_knowledge(item_id: int) -> Dict[str, Any]:
    _require_local_mode_only()
    if not delete_knowledge(item_id):
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    return {"deleted": True, "id": item_id}


# ---------- Code & Build Studio Endpoints ----------


@app.get("/api/code/files")
def api_code_files(authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    return {"files": list_workspace_files()}


@app.post("/api/code/run")
def api_code_run(payload: CodeRunRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization, allow_in_cloud=False)
    return run_python_sandbox(payload.code, payload.filename)


# ---------- AI Job Hunter Endpoints ----------


@app.get("/api/jobs")
def get_jobs() -> Dict[str, Any]:
    _require_local_mode_only()
    return {"profile": get_job_profile(), "jobs": list_jobs()}


@app.put("/api/jobs/profile")
def put_job_profile(payload: JobProfileUpdateRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    return {"profile": update_job_profile(payload.model_dump())}


@app.post("/api/jobs")
def create_job(payload: JobCreateRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    return add_job(
        title=payload.title,
        company=payload.company,
        location=payload.location,
        source=payload.source,
        sponsorship_note=payload.sponsorship_note,
        notes=payload.notes,
    )


class PublicJobHuntRequest(BaseModel):
    target_role: str = Field(default="Software Engineer", min_length=1, max_length=160)
    target_location: str = Field(default="India & Worldwide / Remote", min_length=1, max_length=160)
    india_priority: bool = True
    candidate_name: str = Field(default="Candidate", max_length=160)
    candidate_email: str = Field(default="", max_length=200)
    skills: List[str] = Field(default_factory=list)
    college: str = Field(default="", max_length=160)
    resume_text: str = Field(default="", max_length=20000)
    work_authorization: str = Field(default="Open to India, remote, or visa-sponsored roles", max_length=200)
    availability: str = Field(default="Immediate", max_length=120)
    boards: List[Dict[str, Any]] = Field(default_factory=list)
    include_public_apis: bool = True
    include_referrers: bool = True
    max_results: int = Field(default=8, ge=1, le=15)
    seed_jobs: List[Dict[str, Any]] = Field(default_factory=list)


class CareerAiAgentRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=8000)
    profile: Dict[str, Any] = Field(default_factory=dict)
    jobs: List[Dict[str, Any]] = Field(default_factory=list)
    history: List[Dict[str, str]] = Field(default_factory=list)
    boards: List[Dict[str, Any]] = Field(default_factory=list)
    portal_mode: str = Field(default="", max_length=32)
    gemini_api_key: str = Field(default="", max_length=300)
    groq_api_key: str = Field(default="", max_length=300)
    preferred_provider: str = Field(default="auto", pattern="^(auto|gemini|groq)$")


class TailorJobRequest(BaseModel):
    title: str = Field(default="Open Role", min_length=1, max_length=200)
    company: str = Field(default="Hiring Team", min_length=1, max_length=200)
    location: str = Field(default="India / Remote", max_length=200)
    source_url: str = Field(default="", max_length=1000)
    snippet: str = Field(default="", max_length=20000)
    profile: Dict[str, Any] = Field(default_factory=dict)


class ConnectOrganizationRequest(BaseModel):
    organization: str = Field(..., min_length=1, max_length=160)
    career_url: str = Field(default="", max_length=1000)
    target_role: str = Field(default="", max_length=160)
    target_location: str = Field(default="", max_length=160)
    profile: Dict[str, Any] = Field(default_factory=dict)
    max_results: int = Field(default=6, ge=1, le=12)


class ScoreResumeRequest(BaseModel):
    resume_text: str = Field(default="", max_length=30000)
    target_role: str = Field(default="Software Engineer", max_length=160)
    job_description: str = Field(default="", max_length=20000)
    job_url: str = Field(default="", max_length=1000)
    profile: Dict[str, Any] = Field(default_factory=dict)
    gemini_api_key: str = Field(default="", max_length=300)
    groq_api_key: str = Field(default="", max_length=300)


class BuildProfileFromResumeRequest(BaseModel):
    resume_text: str = Field(default="", max_length=30000)
    target_role: str = Field(default="", max_length=160)
    target_location: str = Field(default="", max_length=160)
    profile: Dict[str, Any] = Field(default_factory=dict)
    available_jobs: List[Dict[str, Any]] = Field(default_factory=list)
    boards: List[Dict[str, Any]] = Field(default_factory=list)
    discover_live_jobs: bool = True
    gemini_api_key: str = Field(default="", max_length=300)
    groq_api_key: str = Field(default="", max_length=300)


@app.post("/api/jobs/parse-resume")
async def parse_uploaded_resume_stateless(file: UploadFile = File(...)) -> Dict[str, Any]:
    """Extract PDF/DOCX/TXT resume text and structured autofill fields in memory without server storage."""
    content = await file.read(10 * 1024 * 1024 + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded resume file is empty.")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Resume exceeds the 10 MB limit.")
    filename = file.filename or "resume.txt"
    extracted = _extract_uploaded_text(filename, content).strip()
    if not extracted:
        raise HTTPException(
            status_code=400,
            detail="Could not extract readable text from this file. Please upload a PDF, DOCX, or TXT resume.",
        )
    parsed = extract_structured_profile_from_resume(extracted)
    return {
        "filename": filename,
        "extracted_text": extracted,
        "parsed": parsed,
    }


@app.post("/api/jobs/public-hunt")
async def public_job_hunt_stateless(payload: PublicJobHuntRequest) -> Dict[str, Any]:
    """Live stateless ATS + public API job discovery with freshness sorting and tailored Apply + Referral prep."""
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(
        run_public_job_hunt,
        target_role=payload.target_role,
        target_location=payload.target_location,
        india_priority=payload.india_priority,
        candidate_name=payload.candidate_name,
        candidate_email=payload.candidate_email,
        skills=payload.skills,
        college=payload.college,
        resume_text=payload.resume_text,
        work_authorization=payload.work_authorization,
        availability=payload.availability,
        boards=payload.boards[:10],
        include_public_apis=payload.include_public_apis,
        include_referrers=payload.include_referrers,
        max_results=payload.max_results,
        seed_jobs=payload.seed_jobs,
    )


@app.post("/api/ai/agent")
async def career_ai_agent_endpoint(payload: CareerAiAgentRequest) -> Dict[str, Any]:
    """Stateless Multi-Agent Career AI: runs live ATS/URL/referrer/web tools + optional Gemini/Groq synthesis."""
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(
        run_career_ai_agent,
        message=payload.message,
        profile=payload.profile,
        jobs=payload.jobs[:20],
        history=payload.history[-10:],
        boards=payload.boards[:12],
        portal_mode=payload.portal_mode,
        gemini_api_key=payload.gemini_api_key,
        groq_api_key=payload.groq_api_key,
        preferred_provider=payload.preferred_provider,
    )


@app.post("/api/ai/tailor-job")
async def tailor_job_stateless(payload: TailorJobRequest) -> Dict[str, Any]:
    """Compare candidate's real resume against a job (optionally fetching public URL) and tailor bullets/questions."""
    from starlette.concurrency import run_in_threadpool

    def _run():
        jd_text = payload.snippet.strip()
        if payload.source_url.strip() and (len(jd_text) < 2800 or jd_text.startswith("Role match")):
            try:
                page = inspect_public_url(payload.source_url.strip())
                fetched_text = str(page.get("cleanText") or "").strip()
                if fetched_text:
                    jd_text = f"{jd_text}\n{fetched_text}".strip()
            except Exception:
                pass
        return analyze_job_vs_resume(
            title=payload.title,
            company=payload.company,
            location=payload.location,
            jd_text=jd_text,
            source_url=payload.source_url.strip(),
            profile=payload.profile,
        )

    return await run_in_threadpool(_run)


@app.post("/api/ai/connect-organization")
async def connect_organization_stateless(payload: ConnectOrganizationRequest) -> Dict[str, Any]:
    """Connect an organization/company URL or name, detect ATS boards, and return 1-click automation bundles."""
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(
        connect_organization_autopilot,
        organization=payload.organization,
        career_url=payload.career_url,
        target_role=payload.target_role,
        target_location=payload.target_location,
        profile=payload.profile,
        max_results=payload.max_results,
    )


@app.post("/api/ai/score-resume")
async def score_resume_stateless(payload: ScoreResumeRequest) -> Dict[str, Any]:
    """Run a 100-point ATS Resume Scorer audit with subscores, keyword gaps, and rewrite suggestions."""
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(
        score_resume_ats,
        resume_text=payload.resume_text,
        target_role=payload.target_role,
        job_description=payload.job_description,
        job_url=payload.job_url,
        profile=payload.profile,
        gemini_api_key=payload.gemini_api_key,
        groq_api_key=payload.groq_api_key,
    )


@app.post("/api/ai/build-profile-from-resume")
async def build_profile_from_resume_stateless(payload: BuildProfileFromResumeRequest) -> Dict[str, Any]:
    """Build candidate profile + ATS-headed resume + matched available job pack from resume text."""
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(
        build_profile_from_resume,
        resume_text=payload.resume_text,
        target_role=payload.target_role,
        target_location=payload.target_location,
        profile=payload.profile,
        available_jobs=payload.available_jobs,
        boards=payload.boards,
        discover_live_jobs=payload.discover_live_jobs,
        gemini_api_key=payload.gemini_api_key,
        groq_api_key=payload.groq_api_key,
    )


@app.post("/api/ai/search")
async def ai_public_web_search(payload: WebSearchRequest) -> Dict[str, Any]:
    """Stateless live web search for Free Workspace research."""
    from starlette.concurrency import run_in_threadpool

    try:
        return await run_in_threadpool(web_search, payload.query, payload.max_results)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/ai/browse")
async def ai_public_browse(payload: BrowseRequest) -> Dict[str, Any]:
    """Stateless SSRF-safe page reader for Free Workspace URL inspection."""
    from starlette.concurrency import run_in_threadpool

    try:
        fb = await run_in_threadpool(inspect_public_url, payload.url)
        return {**fb, "engine": "Stateless HTTP Inspector"}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read page: {exc}")


@app.get("/api/jobs/hidden-radar")
def api_hidden_radar(authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_or_cloud_auth(authorization)
    auth_header = authorization if isinstance(authorization, str) else ""
    if auth_header.lower().startswith("bearer "):
        data, user = _authenticated_cloud_data(auth_header)
        ctx = _load_cloud_candidate_context(data, user)
        return get_hidden_job_radar(profile_override=ctx, active_resume_name=ctx.get("resume_filename") or "Cloud Resume")
    return get_hidden_job_radar()


@app.get("/api/jobs/referrals")
def api_list_referrals(authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_mode_only()
    _require_local_or_cloud_auth(authorization)
    return {"referrals": list_referrals()}


@app.patch("/api/jobs/referrals/{ref_id}")
def api_patch_referral(ref_id: int, payload: ReferralStatusRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        return {"referral": update_referral_status(ref_id, payload.status)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/jobs/{job_id}/apply-draft")
def api_apply_draft(job_id: int, payload: ApplyDraftRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        return {"draft": generate_apply_draft(job_id, payload.recipient_email, payload.mark_applied)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/jobs/{job_id}/referral-draft")
def api_referral_draft(job_id: int, payload: ReferralDraftRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        return {
            "referral": generate_referral_draft(
                job_id, payload.referrer_name, payload.referrer_email, payload.post_context
            )
        }
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.patch("/api/jobs/{job_id}")
def patch_job(job_id: int, payload: JobStatusRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    try:
        updated = update_job_status(job_id, payload.status, payload.notes)
        return {"job": updated}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# ---------- Permissions & Autonomy Endpoints ----------


@app.get("/api/permissions")
def get_permissions() -> Dict[str, Any]:
    _require_local_mode_only()
    return {
        "autonomy_mode": get_autonomy_mode(),
        "levels": PERMISSION_LEVELS,
    }


@app.patch("/api/permissions/mode")
def update_mode(payload: ModeUpdateRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    mode = payload.mode.strip().lower()
    if mode not in {"assistant", "autonomous"}:
        raise HTTPException(status_code=400, detail="Mode must be 'assistant' or 'autonomous'")
    now = utc_now()
    with get_db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('autonomy_mode', ?, ?)",
            (mode, now),
        )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Central Orchestrator', 'Changed Autonomy Mode', 3, 'success', ?, ?)
            """,
            (f"Switched operating mode to {mode.upper()}", now),
        )
    return {"autonomy_mode": mode}


# ---------- Memory Endpoints ----------


@app.get("/api/memory")
def get_memory() -> Dict[str, Any]:
    _require_local_mode_only()
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM memory_entries ORDER BY category, id").fetchall()
    return {"memory": rows_to_dicts(rows)}


@app.post("/api/memory")
def create_memory(payload: MemoryCreateRequest) -> Dict[str, Any]:
    _require_local_mode_only()
    now = utc_now()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO memory_entries (category, key_name, value, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(key_name) DO UPDATE SET
                category = excluded.category,
                value = excluded.value,
                updated_at = excluded.updated_at
            """,
            (payload.category.strip(), payload.key_name.strip(), payload.value.strip(), now),
        )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Memory Agent', 'Saved Memory Entry', 1, 'success', ?, ?)
            """,
            (f"[{payload.category}] {payload.key_name}", now),
        )
        row = conn.execute(
            "SELECT * FROM memory_entries WHERE key_name = ?", (payload.key_name.strip(),)
        ).fetchone()
    return {"entry": dict(row)}


@app.delete("/api/memory/{memory_id}")
def delete_memory(memory_id: int) -> Dict[str, Any]:
    _require_local_mode_only()
    now = utc_now()
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM memory_entries WHERE id = ?", (memory_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Memory entry not found")
        conn.execute("DELETE FROM memory_entries WHERE id = ?", (memory_id,))
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Memory Agent', 'Deleted Memory Entry', 2, 'success', ?, ?)
            """,
            (f"Deleted '{existing['key_name']}'", now),
        )
    return {"deleted": True, "id": memory_id}


# ---------- Activity Logs & Settings ----------


@app.get("/api/logs")
def get_logs() -> Dict[str, Any]:
    _require_local_mode_only()
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 100").fetchall()
    return {"logs": rows_to_dicts(rows)}


@app.get("/api/settings")
def get_settings(authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_mode_only()
    _require_local_or_cloud_auth(authorization)
    with get_db() as conn:
        rows = conn.execute("SELECT key, value, updated_at FROM settings ORDER BY key").fetchall()
    items = rows_to_dicts(rows)
    for item in items:
        if item["key"] == "gemini_api_key" and item["value"]:
            item["value"] = "********" + item["value"][-4:]
    return {"settings": items}


@app.post("/api/settings/llm")
def update_llm_settings(payload: LlmSettingsRequest, authorization: str = Header(default="")) -> Dict[str, Any]:
    _require_local_mode_only()
    _require_local_or_cloud_auth(authorization)
    now = utc_now()
    updates = {"llm_mode": payload.llm_mode.strip().lower()}
    if payload.ollama_model.strip():
        updates["ollama_model"] = payload.ollama_model.strip()
    if payload.gemini_model.strip():
        updates["gemini_model"] = payload.gemini_model.strip()
    if payload.gemini_api_key.strip():
        updates["gemini_api_key"] = payload.gemini_api_key.strip()

    with get_db() as conn:
        for key, value in updates.items():
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
                (key, value, now),
            )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Central Orchestrator', 'Updated LLM Router', 2, 'success', ?, ?)
            """,
            (f"LLM mode set to {updates['llm_mode']}", now),
        )
    return {"updated": True, "llm_mode": updates["llm_mode"]}


# ---------- Planned Job Agent & Public Market Intelligence ----------

class JobPlanPreviewRequest(BaseModel):
    target_role: str = Field(default="Any suitable role", min_length=2, max_length=160)
    target_location: str = Field(default="Any location", min_length=2, max_length=160)
    include_hopin_market_intel: bool = False


class JobPlanExecuteRequest(BaseModel):
    target_role: str = Field(default="Any suitable role", min_length=2, max_length=160)
    target_location: str = Field(default="India & Worldwide / Remote", min_length=2, max_length=160)
    candidate_name: str = Field(default="Candidate", max_length=160)
    candidate_email: str = Field(default="", max_length=200)
    skills: List[str] = Field(default_factory=list)
    resume_text: str = Field(default="", max_length=12000)
    india_priority: bool = True
    followed_companies: List[str] = Field(default_factory=list)
    college: str = Field(default="", max_length=160)
    include_hopin_market_intel: bool = False
    seed_jobs: List[Dict[str, Any]] = Field(default_factory=list)
    offline_mode: bool = False
    max_results: int = Field(default=8, ge=1, le=20)
    approved_steps: List[str] = Field(default_factory=list)
    wait_for_completion: bool = False


class DraftPairRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    company: str = Field(..., min_length=1, max_length=200)
    location: str = Field(default="India / Remote", max_length=200)
    source_url: str = Field(default="", max_length=1000)
    snippet: str = Field(default="", max_length=4000)
    contact_email: str = Field(default="", max_length=200)
    candidate_name: str = Field(default="", max_length=160)
    candidate_email: str = Field(default="", max_length=200)
    skills: List[str] = Field(default_factory=list)
    resume_text: str = Field(default="", max_length=12000)
    college: str = Field(default="", max_length=160)
    referrer_name: str = Field(default="", max_length=160)
    referrer_email: str = Field(default="", max_length=200)
    post_context: str = Field(default="", max_length=500)
    find_referrers: bool = False


class ReadySendRequest(BaseModel):
    to_email: str = Field(default="", max_length=200)
    subject: str = Field(..., min_length=1, max_length=300)
    body: str = Field(..., min_length=1, max_length=12000)
    confirm_level3: bool = False
    job_id: Optional[str] = None
    kind: str = Field(default="application", pattern="^(application|referral)$")
    gmail_access_token: str = Field(default="", max_length=1000)
    smtp_email: str = Field(default="", max_length=200)
    smtp_password: str = Field(default="", max_length=300)


class CloudChatRequest(BaseModel):
    conversation_id: str = Field(..., min_length=1, max_length=100)
    message: str = Field(..., min_length=1, max_length=8000)
    thinking_mode: str = Field(default="deep", pattern="^(fast|deep)$")
    skill_slug: str = Field(default="", max_length=80)
    portal_mode: str = Field(default="", max_length=32)
    gemini_api_key: str = Field(default="", max_length=300)
    groq_api_key: str = Field(default="", max_length=300)
    preferred_provider: str = Field(default="auto", pattern="^(auto|gemini|groq)$")


def _split_csv_list(raw: Any) -> List[str]:
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    if isinstance(raw, str):
        return [s.strip() for s in re.split(r"[,;\n]+", raw) if s.strip()]
    return []


def _load_cloud_candidate_context(data: Any, user: Dict[str, Any]) -> Dict[str, Any]:
    """Load the user's cloud profile and active resume from Supabase."""
    profile_row = data.get_profile(user["id"]) or {}
    pjson = profile_row.get("profile_json") or {}
    docs = data.list_owned("documents", user["id"], limit=25)
    resume_doc = next((d for d in docs if d.get("is_resume")), None) or (docs[0] if docs else {})
    return {
        "candidate_name": profile_row.get("display_name") or user.get("email", "Candidate").split("@")[0],
        "candidate_email": pjson.get("candidate_email") or user.get("email") or "",
        "target_role": pjson.get("target_role") or "Any suitable role",
        "target_location": pjson.get("target_location") or "India & Worldwide / Remote",
        "india_priority": pjson.get("india_priority", True),
        "followed_companies": _split_csv_list(pjson.get("followed_companies")),
        "college": str(pjson.get("college") or "").strip(),
        "skills": _split_csv_list(pjson.get("skills_summary")),
        "work_authorization": str(pjson.get("work_authorization") or "Open to India, remote, or visa-sponsored roles"),
        "availability": str(pjson.get("availability") or "Immediate"),
        "resume_text": str((resume_doc or {}).get("extracted_text") or "")[:12000],
        "resume_filename": str((resume_doc or {}).get("filename") or ""),
    }


@app.post("/api/jobs/plan-preview")
def preview_job_agent_plan(payload: JobPlanPreviewRequest) -> Dict[str, Any]:
    """Return a validated dependency-aware job workflow; this endpoint does not execute it."""
    try:
        plan = build_job_search_plan(
            target_role=payload.target_role,
            target_location=payload.target_location,
            include_hopin_market_intel=payload.include_hopin_market_intel,
        )
        return {"plan": plan_to_dict(plan), "execution_started": False}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/jobs/execute")
async def execute_global_job_hunter(
    payload: JobPlanExecuteRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Launch a durable, executable India-priority & global Job + Referral DAG run."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    cloud_ctx = _load_cloud_candidate_context(data, user)

    resume_text = payload.resume_text.strip() or cloud_ctx["resume_text"]
    skills = payload.skills or cloud_ctx["skills"]
    followed = payload.followed_companies or cloud_ctx["followed_companies"]
    college = payload.college.strip() or cloud_ctx["college"]
    cand_name = (
        cloud_ctx["candidate_name"]
        if payload.candidate_name == "Candidate" and cloud_ctx["candidate_name"]
        else payload.candidate_name
    )
    cand_email = payload.candidate_email.strip() or cloud_ctx["candidate_email"]

    plan = build_job_search_plan(
        target_role=payload.target_role,
        target_location=payload.target_location,
        include_hopin_market_intel=payload.include_hopin_market_intel,
        india_priority=payload.india_priority,
        followed_companies=followed,
        college=college,
    )
    plan_dict = plan_to_dict(plan)
    for step in plan_dict["steps"]:
        if step["step_id"] == "load_candidate":
            step["inputs"] = {
                "candidate_name": cand_name,
                "candidate_email": cand_email,
                "target_role": payload.target_role,
                "target_location": payload.target_location,
                "india_priority": payload.india_priority,
                "followed_companies": followed,
                "college": college,
                "work_authorization": cloud_ctx["work_authorization"],
                "availability": cloud_ctx["availability"],
                "skills": skills,
                "resume_text": resume_text,
            }
        elif step["step_id"] in {"discover_primary", "discover_hidden"}:
            step["inputs"] = {
                "target_role": payload.target_role,
                "target_location": payload.target_location,
                "india_priority": payload.india_priority,
                "followed_companies": followed,
                "max_results": payload.max_results,
                **({"seed_jobs": payload.seed_jobs} if payload.seed_jobs else {}),
            }
        elif step["step_id"] in {"market_research", "company_research", "referral_research"} and payload.offline_mode:
            step["inputs"]["offline_mode"] = True
    snapshot = await runner.start_run(user["id"], plan_dict, approved_steps=payload.approved_steps)
    if _should_run_inline_serverless(payload.wait_for_completion):
        await runner.wait_for_run(snapshot["run"]["id"], timeout=50.0)
        snapshot = runner.get_run_snapshot(user["id"], snapshot["run"]["id"])
    return {**snapshot, "execution_started": True, "persistence": "supabase"}


@app.post("/api/jobs/local-execute")
async def execute_local_job_hunter(payload: JobPlanExecuteRequest) -> Dict[str, Any]:
    """Execute the India-priority & global Job + Referral workflow locally and persist results in SQLite."""
    _require_local_mode_only()
    prof = get_job_profile()
    resume = _get_active_resume()
    resume_text = payload.resume_text.strip() or str(resume.get("extracted_text") or "")
    skills = payload.skills or _split_csv_list(prof.get("skills_summary"))
    followed = payload.followed_companies or _split_csv_list(prof.get("followed_companies"))
    college = payload.college.strip() or str(prof.get("college") or "")
    cand_name = prof.get("candidate_name") or payload.candidate_name or "Candidate"
    cand_email = payload.candidate_email.strip() or prof.get("candidate_email") or ""

    plan = build_job_search_plan(
        target_role=payload.target_role or prof.get("target_role") or "Any suitable role",
        target_location=payload.target_location or prof.get("target_location") or "India & Worldwide / Remote",
        include_hopin_market_intel=payload.include_hopin_market_intel,
        india_priority=payload.india_priority,
        followed_companies=followed,
        college=college,
    )
    plan_dict = plan_to_dict(plan)
    for step in plan_dict["steps"]:
        if step["step_id"] == "load_candidate":
            step["inputs"] = {
                "candidate_name": cand_name,
                "candidate_email": cand_email,
                "target_role": payload.target_role,
                "target_location": payload.target_location,
                "india_priority": payload.india_priority,
                "followed_companies": followed,
                "college": college,
                "work_authorization": prof.get("work_authorization", ""),
                "availability": prof.get("availability", "Immediate"),
                "skills": skills,
                "resume_text": resume_text,
            }
        elif step["step_id"] in {"discover_primary", "discover_hidden"}:
            step["inputs"] = {
                "target_role": payload.target_role,
                "target_location": payload.target_location,
                "india_priority": payload.india_priority,
                "followed_companies": followed,
                "max_results": payload.max_results,
                **({"seed_jobs": payload.seed_jobs} if payload.seed_jobs else {}),
            }
        elif step["step_id"] in {"market_research", "company_research", "referral_research"} and payload.offline_mode:
            step["inputs"]["offline_mode"] = True

    result = await execute_plan(plan_dict, approved_steps=payload.approved_steps)
    drafts = (result["steps"].get("prepare_drafts", {}).get("result") or {}).get("drafts") or []
    scored_by_url = {
        str(j.get("source_url") or "").strip().lower(): j
        for j in ((result["steps"].get("score_fit", {}).get("result") or {}).get("all_scored") or [])
    }
    imported = 0
    for d in drafts:
        scored_item = scored_by_url.get(str(d.get("source_url") or "").strip().lower(), {})
        reasons_text = " | ".join(scored_item.get("reasons") or [])
        details_obj = {
            "source": d.get("source") or "AI Discovery",
            "matched_skills": d.get("matched_skills") or [],
            "application_email": d.get("application_email") or {},
            "referral_leads": d.get("referral_leads") or [],
            "referral_drafts": d.get("referral_drafts") or [],
        }
        saved = add_job(
            title=d["title"],
            company=d["company"],
            location=d["location"],
            source=d.get("source") or "AI Discovery",
            sponsorship_note=d.get("source_url") or "Verify work authorization",
            notes=f"Matched skills: {', '.join(d.get('matched_skills') or [])}",
            source_url=d.get("source_url") or "",
            details=details_obj,
            match_score_override=d.get("match_score"),
            match_reasons_override=reasons_text,
        )
        if not saved.get("duplicate") and saved.get("job"):
            imported += 1
            job_id = saved["job"]["id"]
            update_job_status(job_id, "ready_to_send")
            for r_draft in (d.get("referral_drafts") or [])[:2]:
                generate_referral_draft(
                    job_id,
                    referrer_name=r_draft.get("referrer_name") or "Team Member",
                    referrer_email=r_draft.get("referrer_email") or "",
                    post_context=r_draft.get("reason") or "",
                    custom_subject=r_draft.get("subject") or "",
                    custom_body=r_draft.get("body") or "",
                )
    return {**result, "drafts": drafts, "imported_count": imported, "execution_started": True, "persistence": "sqlite"}


class LocalSavePairRequest(BaseModel):
    job_id: int
    details: Dict[str, Any]


@app.post("/api/jobs/local-save-pair")
def local_save_job_pair(payload: LocalSavePairRequest) -> Dict[str, Any]:
    """Persist refreshed Apply + Referral drafts into SQLite for local-mode jobs."""
    _require_local_mode_only()
    now = utc_now()
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM job_applications WHERE id = ?", (payload.job_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Job not found")
        conn.execute(
            "UPDATE job_applications SET details_json = ?, status = 'ready_to_send', updated_at = ? WHERE id = ?",
            (json.dumps(payload.details), now, payload.job_id),
        )
    return {"saved": True, "job_id": payload.job_id}


@app.post("/api/jobs/import-run/{run_id}")
def import_job_run_results(
    run_id: str,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Import shortlisted opportunities and pre-written apply/referral drafts from a durable run into Supabase."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    try:
        snapshot = runner.get_run_snapshot(user["id"], run_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    steps_by_key = {s["step_key"]: s for s in snapshot.get("steps") or []}
    drafts = (steps_by_key.get("prepare_drafts", {}).get("output_json") or {}).get("drafts") or []
    existing = data.list_owned("job_applications", user["id"], limit=300)
    seen_urls = {str(j.get("source_url") or "").strip().lower() for j in existing if j.get("source_url")}
    seen_pairs = {(str(j.get("title") or "").strip().lower(), str(j.get("company") or "").strip().lower()) for j in existing}

    created_rows: List[Dict[str, Any]] = []
    for d in drafts:
        url = str(d.get("source_url") or "").strip()
        pair = (str(d.get("title") or "").strip().lower(), str(d.get("company") or "").strip().lower())
        if (url and url.lower() in seen_urls) or pair in seen_pairs:
            continue
        if url:
            seen_urls.add(url.lower())
        seen_pairs.add(pair)
        row = data.insert_owned(
            "job_applications",
            user["id"],
            {
                "title": d["title"],
                "company": d["company"],
                "location": d.get("location") or "India / Remote",
                "source_url": url or None,
                "status": "ready_to_send",
                "match_score": d.get("match_score"),
                "eligibility": d.get("eligibility") or "review_required",
                "details": {
                    "source": d.get("source") or "AI Discovery",
                    "matched_skills": d.get("matched_skills") or [],
                    "application_email": d.get("application_email") or {},
                    "referral_leads": d.get("referral_leads") or [],
                    "referral_drafts": d.get("referral_drafts") or [],
                    "run_id": run_id,
                },
            },
        )
        created_rows.append(row)
    return {"imported_count": len(created_rows), "jobs": created_rows, "persistence": "supabase"}


@app.post("/api/jobs/draft-pair")
def generate_stateless_draft_pair(
    payload: DraftPairRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Generate resume-grounded apply email + referral drafts for any job (works with cloud UUIDs or local jobs)."""
    _require_local_or_cloud_auth(authorization)
    cand_name = payload.candidate_name.strip()
    cand_email = payload.candidate_email.strip()
    skills = list(payload.skills)
    resume_text = payload.resume_text.strip()
    college = payload.college.strip()
    work_auth = "Open to India, remote, or visa-sponsored roles"
    availability = "Immediate"

    if authorization.lower().startswith("bearer "):
        data, user = _authenticated_cloud_data(authorization)
        ctx = _load_cloud_candidate_context(data, user)
        cand_name = cand_name or ctx["candidate_name"]
        cand_email = cand_email or ctx["candidate_email"]
        skills = skills or ctx["skills"]
        resume_text = resume_text or ctx["resume_text"]
        college = college or ctx["college"]
        work_auth = ctx["work_authorization"]
        availability = ctx["availability"]
    else:
        prof = get_job_profile()
        local_resume = _get_active_resume()
        cand_name = cand_name or prof.get("candidate_name") or "Candidate"
        cand_email = cand_email or prof.get("candidate_email") or ""
        skills = skills or _split_csv_list(prof.get("skills_summary"))
        resume_text = resume_text or str(local_resume.get("extracted_text") or "")
        college = college or str(prof.get("college") or "")
        work_auth = prof.get("work_authorization") or work_auth
        availability = prof.get("availability") or availability

    evidence = parse_resume_evidence(resume_text, skills=skills, college_hint=college)
    candidate = {
        "candidate_name": cand_name or "Candidate",
        "candidate_email": cand_email,
        "work_authorization": work_auth,
        "availability": availability,
        "skills": evidence.get("skills") or skills,
    }
    job = {
        "title": payload.title,
        "company": payload.company,
        "location": payload.location,
        "source_url": payload.source_url,
        "snippet": payload.snippet,
        "contact_email": payload.contact_email,
        "matched_skills": evidence.get("skills")[:5],
    }
    app_email = build_tailored_application_email(job, candidate, evidence)

    if payload.referrer_name.strip() or payload.referrer_email.strip() or payload.post_context.strip():
        leads = [{
            "company": payload.company,
            "name": payload.referrer_name.strip() or "Team Member",
            "role": f"Employee at {payload.company}",
            "email": payload.referrer_email.strip(),
            "email_verified_publicly": bool(payload.referrer_email.strip()),
            "outreach_channel": "email" if payload.referrer_email.strip() else "linkedin_note",
            "profile_or_post_url": "",
            "reason": payload.post_context.strip() or "User-selected contact",
        }]
    elif payload.find_referrers:
        leads = find_company_referrers(payload.company, target_role=payload.title, college=evidence.get("college") or college, max_results=3)
    else:
        leads = [{
            "company": payload.company,
            "name": f"{payload.company} Team Lead",
            "role": f"Employee at {payload.company}",
            "email": "",
            "email_verified_publicly": False,
            "outreach_channel": "linkedin_note",
            "profile_or_post_url": "",
            "reason": "Direct referral outreach",
        }]

    referral_drafts = [build_tailored_referral_message(job, lead, candidate, evidence) for lead in leads]
    return {
        "application_email": app_email,
        "referral_leads": leads,
        "referral_drafts": referral_drafts,
        "evidence": evidence,
    }


@app.post("/api/jobs/ready-send")
def ready_send_email(
    payload: ReadySendRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Send an explicitly Level-3-approved application or referral email, or return Gmail Compose URL."""
    _require_local_or_cloud_auth(authorization)
    auth_header = authorization if isinstance(authorization, str) else ""
    cloud_auth = None
    if auth_header.lower().startswith("bearer "):
        cloud_auth = _authenticated_cloud_data(auth_header)

    try:
        res = send_ready_email(
            to_email=payload.to_email,
            subject=payload.subject,
            body=payload.body,
            confirm_level3=payload.confirm_level3,
            gmail_access_token=payload.gmail_access_token,
            smtp_email=payload.smtp_email,
            smtp_password=payload.smtp_password,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    status_updated = False
    if res.get("sent") and payload.job_id:
        next_status = "applied" if payload.kind == "application" else "referral_sent"
        if cloud_auth is not None:
            data, user = cloud_auth
            try:
                data.update_owned("job_applications", user["id"], payload.job_id, {"status": next_status})
                status_updated = True
            except Exception:
                status_updated = False
        elif str(payload.job_id).isdigit():
            try:
                update_job_status(int(payload.job_id), next_status)
                status_updated = True
            except Exception:
                status_updated = False
    return {**res, "status_updated": status_updated}


@app.post("/api/jobs/public-send")
def public_send_email(payload: ReadySendRequest) -> Dict[str, Any]:
    """Stateless Level-3-gated application/referral sender or Gmail compose helper for Free Workspace."""
    try:
        return send_ready_email(
            to_email=payload.to_email,
            subject=payload.subject,
            body=payload.body,
            confirm_level3=payload.confirm_level3,
            gmail_access_token=payload.gmail_access_token,
            smtp_email=payload.smtp_email,
            smtp_password=payload.smtp_password,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/cloud/chat")
def cloud_chat(
    payload: CloudChatRequest,
    authorization: str = Header(default=""),
) -> Dict[str, Any]:
    """Chat grounded in the signed-in user's Supabase profile, resume, memories, and knowledge."""
    data, user = _authenticated_cloud_data(authorization)
    conv = data.get_owned("conversations", user["id"], payload.conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    user_msg = data.insert_owned(
        "messages",
        user["id"],
        {"conversation_id": payload.conversation_id, "role": "user", "content": payload.message, "metadata": {}},
    )
    ctx = _load_cloud_candidate_context(data, user)
    memories = data.list_owned("memories", user["id"], limit=20)
    knowledge = data.list_owned("knowledge_items", user["id"], limit=10)
    mem_lines = "\n".join(f"- [{m.get('category')}] {m.get('memory_key')}: {m.get('memory_value')}" for m in memories)
    know_lines = "\n".join(f"- {k.get('title')}: {str(k.get('content_text') or '')[:200]}" for k in knowledge)
    extra = (
        f"CLOUD CANDIDATE PROFILE:\nName: {ctx['candidate_name']} | Role: {ctx['target_role']} | "
        f"Location: {ctx['target_location']} | India Priority: {ctx['india_priority']} | "
        f"Followed Companies: {', '.join(ctx['followed_companies'])}\n"
        f"Skills: {', '.join(ctx['skills'])}\n\n"
        f"CLOUD RESUME ({ctx['resume_filename'] or 'none'}):\n{ctx['resume_text'][:3500]}\n\n"
        f"CLOUD MEMORIES:\n{mem_lines or '- None'}\n\n"
        f"CLOUD KNOWLEDGE:\n{know_lines or '- None'}"
    )
    portal_kit_out = None
    if payload.portal_mode.strip():
        llm_res, provider = None, ""
    else:
        llm_res, provider = _query_neural_brain(
            payload.message,
            skill_slug=payload.skill_slug,
            thinking_mode=payload.thinking_mode,
            extra_context=extra,
            include_local_context=False,
            gemini_api_key=payload.gemini_api_key,
        )
    if llm_res:
        thought, clean = _split_thinking_block(llm_res["reply"])
        assistant_text = clean
        provider_label = f"{provider} ({llm_res['model']})"
    else:
        agent_out = run_career_ai_agent(
            message=payload.message,
            profile={
                "candidate_name": ctx.get("candidate_name", ""),
                "candidate_email": ctx.get("candidate_email", ""),
                "target_role": ctx.get("target_role", ""),
                "target_location": ctx.get("target_location", ""),
                "india_priority": ctx.get("india_priority", True),
                "skills": ctx.get("skills", []),
                "college": ctx.get("college", ""),
                "work_authorization": ctx.get("work_authorization", ""),
                "availability": ctx.get("availability", "Immediate"),
                "resume_text": ctx.get("resume_text", ""),
            },
            portal_mode=payload.portal_mode,
            gemini_api_key=payload.gemini_api_key,
            groq_api_key=payload.groq_api_key,
            preferred_provider=payload.preferred_provider,
        )
        assistant_text = agent_out["reply"]
        thought = "\n".join(
            f"[{t.get('agent')}] {t.get('summary')}" for t in (agent_out.get("tool_trace") or [])
        )
        provider_label = agent_out.get("provider") or "Live Tool-Use Career Agents"
        portal_kit_out = (agent_out.get("actions") or {}).get("portal_kit")

    assistant_msg = data.insert_owned(
        "messages",
        user["id"],
        {
            "conversation_id": payload.conversation_id,
            "role": "assistant",
            "content": assistant_text,
            "metadata": {
                "provider": provider_label,
                "thinking_trace": thought,
                **({"portal_kit": portal_kit_out} if portal_kit_out else {}),
            },
        },
    )
    return {
        "conversation_id": payload.conversation_id,
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "provider": provider_label,
        "persistence": "supabase",
    }


@app.get("/api/integrations/hopin/market-report")
def get_hopin_public_market_report() -> Dict[str, Any]:
    """Read Hopin's public aggregate report; no Hopin account access or job application."""
    try:
        return fetch_market_report()
    except HopinSourceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
