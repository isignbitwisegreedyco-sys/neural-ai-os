"""FastAPI Backend for the Personal Autonomous AI Agent (Neural Self-Evolving OS)."""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional
from io import BytesIO

from fastapi import FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from agents import custom_plugins
from agents.browser_agent import browse_webpage, fill_form_on_webpage, list_browser_sessions, web_search
from agents.code_studio import list_workspace_files, run_python_sandbox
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
)

app = FastAPI(
    title="Personal Autonomous AI Agent — Neural OS API",
    version="0.3.0",
    description="Self-Evolving Local AI Assistant with File Context, Playwright Browser Automation, and Auto-Heal Diagnostics.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount hot-pluggable self-evolved features router
app.include_router(custom_plugins.router)


@app.on_event("startup")
def on_startup() -> None:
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
    target_location: str = "Worldwide / Remote"
    skills_summary: str = ""
    salary: str = "Negotiable"
    work_authorization: str = "Open to local, remote, or visa-sponsored roles"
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
    with get_db() as conn:
        msg_count = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        task_count = conn.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        job_count = conn.execute("SELECT COUNT(*) FROM job_applications").fetchone()[0]
        doc_count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
        evo_count = conn.execute("SELECT COUNT(*) FROM evolutions").fetchone()[0]
    return {
        "status": "online",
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
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM messages ORDER BY id ASC").fetchall()
    return {"messages": rows_to_dicts(rows)}


@app.post("/api/chat")
async def post_chat(payload: ChatRequest) -> Dict[str, Any]:
    return await handle_user_command(
        payload.message,
        thinking_mode=payload.thinking_mode,
        skill_slug=payload.skill_slug,
    )


@app.get("/api/tasks")
def get_tasks() -> Dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC LIMIT 50").fetchall()
    return {"tasks": rows_to_dicts(rows)}


@app.get("/api/agents")
def get_agents() -> Dict[str, Any]:
    return {"agents": agent_catalog(), "legacy_registry": AGENTS_REGISTRY}


class AgentPlanExecuteRequest(BaseModel):
    plan: Dict[str, Any]
    approved_steps: List[str] = Field(default_factory=list)


class AgentRunRecoverRequest(BaseModel):
    approved_steps: List[str] = Field(default_factory=list)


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
    data = _get_cloud_data_store()
    try:
        user = data.authenticate(authorization.split(" ", 1)[1].strip())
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
        return {**snapshot, "persistence": "supabase"}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))


# ---------- Neural Self-Evolution & Auto-Heal Endpoints ----------


@app.get("/api/evolve/diagnostics")
def get_diagnostics() -> Dict[str, Any]:
    return run_diagnostics()


@app.post("/api/evolve/heal")
def post_auto_heal() -> Dict[str, Any]:
    return run_auto_heal()


@app.get("/api/evolve/list")
def get_evolutions() -> Dict[str, Any]:
    return {"evolutions": list_evolutions()}


@app.post("/api/evolve/propose")
def post_propose_evolution(payload: EvolvePromptRequest) -> Dict[str, Any]:
    try:
        return {"evolution": propose_evolution(payload.prompt)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/evolve/apply/{evo_id}")
def post_apply_evolution(evo_id: int) -> Dict[str, Any]:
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
        return _cloud_runtime().data.authenticate(token)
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


@app.get("/api/cloud/status")
def cloud_storage_status() -> Dict[str, Any]:
    try:
        services = _cloud_runtime()
        return {
            "configured": True,
            "database": "Supabase",
            "object_storage": "Cloudflare R2",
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
    return {"documents": _cloud_runtime().list_documents(user["id"])}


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
    document = services.data.get_owned("documents", user["id"], document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return {
        "download_url": services.objects.create_download_url(document["object_key"]),
        "expires_in_seconds": 300,
    }


@app.delete("/api/cloud/files/{document_id}")
def cloud_delete_file(
    document_id: str,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    user = _cloud_user(authorization)
    deleted = _cloud_runtime().delete_document(user["id"], document_id)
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
    return {"documents": list_documents()}


@app.post("/api/files/upload")
async def upload_file(
    file: UploadFile = File(...),
    doc_type: str = Form("context"),
    is_resume: bool = Form(False),
) -> Dict[str, Any]:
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
    doc = save_pasted_context(
        title=payload.title,
        content=payload.content,
        is_resume=payload.is_resume,
    )
    return {"document": doc}


@app.delete("/api/files/{doc_id}")
def remove_file(doc_id: int) -> Dict[str, Any]:
    if not delete_document(doc_id):
        raise HTTPException(status_code=404, detail="Document not found")
    return {"deleted": True, "id": doc_id}


# ---------- Authorized Local Computer File Endpoints ----------


@app.get("/api/local-files/folders")
def get_authorized_folders() -> Dict[str, Any]:
    return {"folders": list_authorized_folders()}


@app.post("/api/local-files/folders")
def authorize_folder(payload: AuthorizeFolderRequest) -> Dict[str, Any]:
    try:
        folder = add_authorized_folder(payload.folder_path, payload.label)
        return {"folder": folder}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.delete("/api/local-files/folders/{folder_id}")
def revoke_folder(folder_id: int) -> Dict[str, Any]:
    if not remove_authorized_folder(folder_id):
        raise HTTPException(status_code=404, detail="Authorized folder not found")
    return {"revoked": True, "id": folder_id}


@app.get("/api/local-files/browse")
def browse_local(path: str = Query(..., min_length=1)) -> Dict[str, Any]:
    try:
        return browse_local_folder(path)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/local-files/read")
def read_local(payload: ReadLocalFileRequest) -> Dict[str, Any]:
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
    return {"sessions": list_browser_sessions()}


@app.post("/api/browser/browse")
async def browser_browse(payload: BrowseRequest) -> Dict[str, Any]:
    try:
        return await browse_webpage(payload.url)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Browser error: {exc}")


@app.post("/api/browser/fill-form")
async def browser_fill_form(payload: FillFormRequest) -> Dict[str, Any]:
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
    safe = os.path.basename(filename)
    full_path = os.path.join(SCREENSHOTS_DIR, safe)
    if not os.path.isfile(full_path):
        raise HTTPException(status_code=404, detail="Screenshot not found")
    return FileResponse(full_path, media_type="image/png")


@app.post("/api/browser/search")
def api_web_search(payload: WebSearchRequest) -> Dict[str, Any]:
    try:
        return web_search(payload.query, payload.max_results)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/browser/ask")
def api_ask_page(payload: AskPageRequest) -> Dict[str, Any]:
    prompt = f"Based on the webpage ({payload.url}), answer: {payload.question}"
    llm_res, provider = _query_neural_brain(
        prompt,
        skill_slug="comet-web-researcher",
        thinking_mode="fast",
        extra_context=payload.page_text[:10000],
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
    return {"skills": list_skills()}


@app.post("/api/skills")
def api_create_skill(payload: SkillCreateRequest) -> Dict[str, Any]:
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
    try:
        return {"skill": toggle_skill(skill_id)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.delete("/api/skills/{skill_id}")
def api_delete_skill(skill_id: int) -> Dict[str, Any]:
    if not delete_skill(skill_id):
        raise HTTPException(status_code=404, detail="Custom skill not found or built-in skill cannot be deleted")
    return {"deleted": True, "id": skill_id}


@app.get("/api/knowledge")
def api_list_knowledge() -> Dict[str, Any]:
    return {"knowledge": list_knowledge()}


@app.post("/api/knowledge/learn")
def api_learn_knowledge(payload: LearnRequest) -> Dict[str, Any]:
    return learn_from_content(
        title=payload.title,
        content=payload.content,
        source_type=payload.source_type,
        source_ref=payload.source_ref,
        auto_build_skill=payload.auto_build_skill,
    )


@app.delete("/api/knowledge/{item_id}")
def api_delete_knowledge(item_id: int) -> Dict[str, Any]:
    if not delete_knowledge(item_id):
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    return {"deleted": True, "id": item_id}


# ---------- Code & Build Studio Endpoints ----------


@app.get("/api/code/files")
def api_code_files() -> Dict[str, Any]:
    return {"files": list_workspace_files()}


@app.post("/api/code/run")
def api_code_run(payload: CodeRunRequest) -> Dict[str, Any]:
    return run_python_sandbox(payload.code, payload.filename)


# ---------- AI Job Hunter Endpoints ----------


@app.get("/api/jobs")
def get_jobs() -> Dict[str, Any]:
    return {"profile": get_job_profile(), "jobs": list_jobs()}


@app.put("/api/jobs/profile")
def put_job_profile(payload: JobProfileUpdateRequest) -> Dict[str, Any]:
    return {"profile": update_job_profile(payload.model_dump())}


@app.post("/api/jobs")
def create_job(payload: JobCreateRequest) -> Dict[str, Any]:
    return add_job(
        title=payload.title,
        company=payload.company,
        location=payload.location,
        source=payload.source,
        sponsorship_note=payload.sponsorship_note,
        notes=payload.notes,
    )


@app.get("/api/jobs/hidden-radar")
def api_hidden_radar() -> Dict[str, Any]:
    return get_hidden_job_radar()


@app.get("/api/jobs/referrals")
def api_list_referrals() -> Dict[str, Any]:
    return {"referrals": list_referrals()}


@app.patch("/api/jobs/referrals/{ref_id}")
def api_patch_referral(ref_id: int, payload: ReferralStatusRequest) -> Dict[str, Any]:
    try:
        return {"referral": update_referral_status(ref_id, payload.status)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/jobs/{job_id}/apply-draft")
def api_apply_draft(job_id: int, payload: ApplyDraftRequest) -> Dict[str, Any]:
    try:
        return {"draft": generate_apply_draft(job_id, payload.recipient_email, payload.mark_applied)}
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/jobs/{job_id}/referral-draft")
def api_referral_draft(job_id: int, payload: ReferralDraftRequest) -> Dict[str, Any]:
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
    return {
        "autonomy_mode": get_autonomy_mode(),
        "levels": PERMISSION_LEVELS,
    }


@app.patch("/api/permissions/mode")
def update_mode(payload: ModeUpdateRequest) -> Dict[str, Any]:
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
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM memory_entries ORDER BY category, id").fetchall()
    return {"memory": rows_to_dicts(rows)}


@app.post("/api/memory")
def create_memory(payload: MemoryCreateRequest) -> Dict[str, Any]:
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
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 100").fetchall()
    return {"logs": rows_to_dicts(rows)}


@app.get("/api/settings")
def get_settings() -> Dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute("SELECT key, value, updated_at FROM settings ORDER BY key").fetchall()
    items = rows_to_dicts(rows)
    for item in items:
        if item["key"] == "gemini_api_key" and item["value"]:
            item["value"] = "********" + item["value"][-4:]
    return {"settings": items}


@app.post("/api/settings/llm")
def update_llm_settings(payload: LlmSettingsRequest) -> Dict[str, Any]:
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
    target_location: str = Field(default="Any location", min_length=2, max_length=160)
    candidate_name: str = Field(default="Candidate", max_length=160)
    candidate_email: str = Field(default="", max_length=200)
    skills: List[str] = Field(default_factory=list)
    resume_text: str = Field(default="", max_length=12000)
    include_hopin_market_intel: bool = False
    seed_jobs: List[Dict[str, Any]] = Field(default_factory=list)
    offline_mode: bool = False
    approved_steps: List[str] = Field(default_factory=list)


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
    """Launch a durable, executable global Job Hunter DAG run persisted to the user's cloud account."""
    data, user = _authenticated_cloud_data(authorization)
    runner = _get_durable_runner(data)
    plan = build_job_search_plan(
        target_role=payload.target_role,
        target_location=payload.target_location,
        include_hopin_market_intel=payload.include_hopin_market_intel,
    )
    plan_dict = plan_to_dict(plan)
    for step in plan_dict["steps"]:
        if step["step_id"] == "load_candidate":
            step["inputs"] = {
                "candidate_name": payload.candidate_name,
                "candidate_email": payload.candidate_email,
                "target_role": payload.target_role,
                "target_location": payload.target_location,
                "skills": payload.skills,
                "resume_text": payload.resume_text,
            }
        elif step["step_id"] in {"discover_primary", "discover_hidden"}:
            step["inputs"] = {
                "target_role": payload.target_role,
                "target_location": payload.target_location,
                **({"seed_jobs": payload.seed_jobs} if payload.seed_jobs else {}),
            }
        elif step["step_id"] in {"market_research", "company_research"} and payload.offline_mode:
            step["inputs"]["offline_mode"] = True
    snapshot = await runner.start_run(user["id"], plan_dict, approved_steps=payload.approved_steps)
    return {**snapshot, "execution_started": True, "persistence": "supabase"}


@app.get("/api/integrations/hopin/market-report")
def get_hopin_public_market_report() -> Dict[str, Any]:
    """Read Hopin's public aggregate report; no Hopin account access or job application."""
    try:
        return fetch_market_report()
    except HopinSourceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
