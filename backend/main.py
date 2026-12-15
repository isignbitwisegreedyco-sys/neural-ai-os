"""FastAPI Backend for the Personal Autonomous AI Agent (Phase 1)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agents.job_hunter import USER_JOB_PROFILE, add_job, list_jobs, update_job_status
from agents.orchestrator import (
    AGENTS_REGISTRY,
    PERMISSION_LEVELS,
    get_autonomy_mode,
    handle_user_command,
)
from database import get_db, init_db, rows_to_dicts, utc_now

app = FastAPI(
    title="Personal Autonomous AI Agent API",
    version="0.1.0",
    description="Phase 1 local FastAPI + SQLite backend for your Personal Autonomous AI Agent.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


# ---------- Request Models ----------


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)


class JobCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    company: str = Field(..., min_length=1, max_length=200)
    location: str = Field(default="Dubai, UAE", max_length=200)
    source: str = Field(default="LinkedIn", max_length=100)
    sponsorship_note: str = Field(default="Verify visa sponsorship", max_length=200)
    notes: str = Field(default="", max_length=2000)


class JobStatusRequest(BaseModel):
    status: str
    notes: str = ""


class ModeUpdateRequest(BaseModel):
    mode: str


class MemoryCreateRequest(BaseModel):
    category: str = Field(default="general", min_length=1, max_length=60)
    key_name: str = Field(..., min_length=1, max_length=120)
    value: str = Field(..., min_length=1, max_length=1000)


# ---------- Core Endpoints ----------


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    with get_db() as conn:
        msg_count = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        task_count = conn.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        job_count = conn.execute("SELECT COUNT(*) FROM job_applications").fetchone()[0]
    return {
        "status": "online",
        "phase": "Phase 1 — Foundation",
        "autonomy_mode": get_autonomy_mode(),
        "database": "sqlite (connected)",
        "counts": {"messages": msg_count, "tasks": task_count, "jobs": job_count},
    }


@app.get("/api/messages")
def get_messages() -> Dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM messages ORDER BY id ASC").fetchall()
    return {"messages": rows_to_dicts(rows)}


@app.post("/api/chat")
def post_chat(payload: ChatRequest) -> Dict[str, Any]:
    return handle_user_command(payload.message)


@app.get("/api/tasks")
def get_tasks() -> Dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC LIMIT 50").fetchall()
    return {"tasks": rows_to_dicts(rows)}


@app.get("/api/agents")
def get_agents() -> Dict[str, Any]:
    return {"agents": AGENTS_REGISTRY}


# ---------- AI Job Hunter Endpoints ----------


@app.get("/api/jobs")
def get_jobs() -> Dict[str, Any]:
    return {"profile": USER_JOB_PROFILE, "jobs": list_jobs()}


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
    return {"settings": rows_to_dicts(rows)}
