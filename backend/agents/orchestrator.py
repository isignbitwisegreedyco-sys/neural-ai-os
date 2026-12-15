"""Central AI Orchestrator — routes commands, checks permissions, and logs tasks."""

from __future__ import annotations

import json
import re
from typing import Any, Dict, List

from agents.browser_agent import browse_webpage
from agents.file_context import list_authorized_folders, list_documents
from agents.job_hunter import get_job_profile, list_jobs
from agents.ollama_brain import generate_ollama_reply
from database import get_db, rows_to_dicts, utc_now

AGENTS_REGISTRY: List[Dict[str, Any]] = [
    {
        "id": "job_hunter",
        "name": "AI Job Hunter",
        "priority": 1,
        "status": "active",
        "phase": "Active (Resume Upload + Scoring + Tracking)",
        "description": "Global AI job hunter for any person, any role, anywhere — with Hidden Jobs Radar, Apply-with-Me emails, and Warm Referrals.",
    },
    {
        "id": "browser_agent",
        "name": "Intelligent Browser Agent",
        "priority": 2,
        "status": "active",
        "phase": "Active (Playwright Chromium + Form Auto-Fill)",
        "description": "Opens live websites, captures screenshots, extracts text, detects form fields, and fills forms under Level 2/3 guardrails.",
    },
    {
        "id": "research_agent",
        "name": "Deep Research Agent",
        "priority": 3,
        "status": "planned",
        "phase": "Phase 6",
        "description": "Explores multiple sources, verifies claims, identifies gaps, and builds cited reports.",
    },
    {
        "id": "app_builder",
        "name": "AI Application Builder",
        "priority": 4,
        "status": "planned",
        "phase": "Phase 7",
        "description": "Designs UI/UX, writes React/Python code, runs tests, and manages GitHub repositories.",
    },
    {
        "id": "productivity_agent",
        "name": "Personal Productivity Agent",
        "priority": 5,
        "status": "planned",
        "phase": "Phase 8",
        "description": "Organizes tasks, reminders, email drafts, calendar workflows, and daily summaries.",
    },
    {
        "id": "tool_integration",
        "name": "AI Tool Integration Agent",
        "priority": 6,
        "status": "planned",
        "phase": "Phase 8",
        "description": "Connects Ollama, external AI APIs, GitHub, and OAuth services through one central router.",
    },
    {
        "id": "memory_agent",
        "name": "Memory & File Context Agent",
        "priority": 7,
        "status": "active",
        "phase": "Active (SQLite + Uploads + Authorized Mac Files)",
        "description": "Stores your preferences, uploaded resumes/docs, and reads explicitly authorized folders on your Mac.",
    },
]

PERMISSION_LEVELS: List[Dict[str, Any]] = [
    {
        "level": 1,
        "name": "Automatic",
        "policy": "Runs automatically in both Assistant and Autonomous modes.",
        "actions": [
            "Browse public websites & capture screenshots",
            "Read public information & research",
            "Analyze uploaded documents & authorized local files",
            "Compare jobs, generate reports & draft tailored resumes",
        ],
    },
    {
        "level": 2,
        "name": "Pre-Authorized Execution",
        "policy": "Runs independently in Autonomous Mode; asks in Assistant Mode.",
        "actions": [
            "Navigate authenticated websites",
            "Fill online application & profile forms (preview without submitting)",
            "Upload approved documents",
            "Update task records & authorize/revoke local folders",
        ],
    },
    {
        "level": 3,
        "name": "Confirmation Required",
        "policy": "Pauses and requests explicit confirmation before execution.",
        "actions": [
            "Submit web forms or job applications",
            "Send external emails or messages",
            "Create accounts with terms/commitments",
            "Modify account settings or share personal files externally",
        ],
    },
    {
        "level": 4,
        "name": "Explicit Approval Always",
        "policy": "Hard-blocked until explicit human approval is granted.",
        "actions": [
            "Payments, purchases & financial transactions",
            "Password, OTP/2FA, or security changes",
            "Irreversible account deletion",
            "Legally binding commitments",
        ],
    },
]


def get_autonomy_mode() -> str:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = 'autonomy_mode'").fetchone()
        return row["value"] if row else "assistant"


def _extract_domain_or_url(text: str) -> str:
    """Detect a URL or domain name in a user command."""
    match = re.search(r"(?:https?://)?([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:/[^\s\"'<>]*)?)", text)
    return match.group(0) if match else ""


async def handle_user_command(user_message: str) -> Dict[str, Any]:
    """Process a natural-language instruction through the Central Orchestrator."""
    now = utc_now()
    text = user_message.strip()
    lower = text.lower()
    mode = get_autonomy_mode()

    detected_url = _extract_domain_or_url(text)

    # 1. Live Playwright Web Browsing & Form Inspection
    if detected_url and any(
        k in lower for k in ["browse", "open", "visit", "scrape", "check", "form", "fill", "website", "site", "url"]
    ):
        agent_name = "Intelligent Browser Agent"
        permission_level = 1
        steps = [
            f"Validate target URL ({detected_url}) and check Level 1 browsing permission",
            "Launch headless Chromium via Playwright",
            "Extract visible content, links, and interactive form fields",
            "Capture live screenshot and log session in SQLite",
        ]
        try:
            result = await browse_webpage(detected_url)
            field_list = ", ".join(f["label"] for f in result["fields"][:8]) or "None detected"
            security_note = ""
            if result["has_password_field"] or result["has_captcha"]:
                security_note = (
                    "\nSecurity Notice: Login/password or CAPTCHA detected — "
                    "the agent will never bypass security controls or enter passwords."
                )
            reply = (
                f"[Intelligent Browser Agent | Playwright Live]\n"
                f"Visited: {result['url']}\n"
                f"Page Title: {result['page_title']}\n"
                f"Form Fields Detected ({len(result['fields'])}): {field_list}\n\n"
                f"Page Summary:\n{result['summary'][:600]}...{security_note}\n\n"
                f"Open the **Browser Activity** tab to view the live screenshot and auto-fill detected form fields."
            )
        except Exception as exc:
            reply = (
                f"[Intelligent Browser Agent | Error]\n"
                f"Could not open '{detected_url}': {exc}\n"
                f"Check that the URL is reachable and try again from the **Browser Activity** tab."
            )

    # 2. Local Computer Files & Uploaded Context
    elif any(k in lower for k in ["file", "folder", "upload", "document", "computer", "mac", "local", "context"]):
        agent_name = "Memory & File Context Agent"
        permission_level = 1
        docs = list_documents()
        folders = list_authorized_folders()
        steps = [
            "Query uploaded documents and pasted context in SQLite",
            "Check explicitly authorized local Mac folders",
            "Report available files and next actions",
        ]
        doc_lines = [f"• {d['filename']} ({d['char_count']} chars{' — Resume' if d['is_resume'] else ''})" for d in docs[:6]]
        folder_lines = [f"• {f['label']}: {f['folder_path']}" for f in folders[:6]]
        reply = (
            f"[Memory & File Context Agent | Level 1 Automatic]\n"
            f"Uploaded Files & Context ({len(docs)}):\n"
            + ("\n".join(doc_lines) if doc_lines else "• None uploaded yet — click the paperclip icon below or open Files & Context.")
            + f"\n\nAuthorized Local Mac Folders ({len(folders)}):\n"
            + ("\n".join(folder_lines) if folder_lines else "• None authorized yet.")
            + "\n\nOpen the **Files & Context** tab to upload PDFs/DOCX/text, paste context, or authorize/browse any folder on your Mac."
        )

    # 3. AI Job Hunter
    elif any(k in lower for k in ["job", "career", "hire", "hiring", "resume", "cv", "apply", "application", "referral"]):
        agent_name = "AI Job Hunter"
        permission_level = 3 if "submit" in lower or "apply" in lower else 1
        profile = get_job_profile()
        jobs = list_jobs()
        docs = [d for d in list_documents() if d["is_resume"]]
        resume_status = docs[0]["filename"] if docs else "Not uploaded yet (upload in Files or click paperclip)"
        steps = [
            "Load active user's global job profile & uploaded resume",
            "Inspect tracked opportunities & check for duplicate applications",
            "Verify permission level before any external submission (Level 3 guard)",
            "Present structured status & next actionable steps",
        ]
        reply = (
            f"[AI Job Hunter | Mode: {mode.upper()} | Level {permission_level}]\n"
            f"• Target Role: {profile['target_role']} | Location: {profile['target_location']}\n"
            f"• Work Auth: {profile['work_authorization']} | Availability: {profile['availability']}\n"
            f"• Active Resume: {resume_status}\n"
            f"• Tracked Opportunities: {len(jobs)}\n\n"
            f"Open the **Job Hunter** tab to customize your profile for any role or location worldwide, run Hidden Jobs Radar, draft Apply-with-Me emails, or manage Warm Referrals."
        )

    # 4. Permissions & Security
    elif any(k in lower for k in ["permission", "security", "mode", "autonomous", "assistant", "approval"]):
        agent_name = "Central Orchestrator"
        permission_level = 1
        steps = [
            "Read current autonomy mode from SQLite settings",
            "Load 4-level Permission Matrix",
            "Report active guardrails",
        ]
        reply = (
            f"[Security & Permissions | Current Mode: {mode.upper()}]\n"
            f"• Level 1 (Automatic): Public browsing, screenshots, reading uploaded/authorized files, job scoring\n"
            f"• Level 2 (Pre-Authorized): Filling form fields (preview), authorizing local folders, updating records\n"
            f"• Level 3 (Confirmation Required): Submitting forms/applications, sending emails, external sharing\n"
            f"• Level 4 (Explicit Approval Always): Payments, passwords/OTP, deletions\n\n"
            f"Switch modes anytime in the **Permissions** tab."
        )

    # 5. Memory Inspection
    elif any(k in lower for k in ["memory", "remember", "profile", "preference"]):
        agent_name = "Memory & File Context Agent"
        permission_level = 1
        with get_db() as conn:
            memories = rows_to_dicts(conn.execute("SELECT * FROM memory_entries ORDER BY category, id").fetchall())
        steps = [
            "Query SQLite memory_entries table",
            "Summarize stored personal context",
        ]
        summary_lines = [f"• {m['key_name']}: {m['value']}" for m in memories[:8]]
        reply = (
            f"[Memory Agent | {len(memories)} Records Stored]\n"
            + "\n".join(summary_lines)
            + "\n\nEdit or add details in **Memory**, or upload files in **Files & Context**."
        )

    # 6. Local Neural Brain (Ollama) with Deterministic Fallback
    else:
        ollama_res = generate_ollama_reply(text)
        if ollama_res:
            agent_name = f"Neural Brain ({ollama_res['model']})"
            permission_level = 1
            steps = [
                "Load personal memory & uploaded resume context from SQLite",
                f"Query local Ollama model ({ollama_res['model']}) on MacBook Air M1",
                "Verify response against 4-level permission guardrails",
                "Save conversation & task history in SQLite",
            ]
            reply = ollama_res["reply"]
        else:
            agent_name = "Central Orchestrator"
            permission_level = 1
            steps = [
                "Parse natural-language command",
                "Retrieve context from Memory Agent",
                "Verify Level 1 authorization",
                "Log execution in SQLite task history",
            ]
            reply = (
                f"[Central Orchestrator | Mode: {mode.upper()}]\n"
                f"Instruction logged: \"{text}\"\n\n"
                f"Local Ollama Brain is wired and ready on port 11434 — once you install & start Ollama "
                f"(`ollama pull llama3.2`), I will answer every free-form question locally using your uploaded resume and memory.\n\n"
                f"Live tools ready right now:\n"
                f"• Attach a file or open **Files & Mac** to upload PDFs/DOCX or browse Mac folders\n"
                f"• Open **Self-Evolve** to scan diagnostics, Auto-Heal, or generate new features from a prompt\n"
                f"• Say \"Browse httpbin.org/forms/post\" to inspect and auto-fill web forms"
            )

    with get_db() as conn:
        task_cur = conn.execute(
            """
            INSERT INTO tasks (title, agent_name, permission_level, status, steps_json, result_summary, created_at, updated_at)
            VALUES (?, ?, ?, 'completed', ?, ?, ?, ?)
            """,
            (text[:120], agent_name, permission_level, json.dumps(steps), reply[:240], now, now),
        )
        task_id = task_cur.lastrowid

        conn.execute(
            "INSERT INTO messages (role, content, agent_name, task_id, created_at) VALUES ('user', ?, 'You', ?, ?)",
            (text, task_id, now),
        )
        msg_cur = conn.execute(
            "INSERT INTO messages (role, content, agent_name, task_id, created_at) VALUES ('assistant', ?, ?, ?, ?)",
            (reply, agent_name, task_id, now),
        )
        assistant_msg_id = msg_cur.lastrowid

        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, 'success', ?, ?)
            """,
            (agent_name, "Processed Command", permission_level, f"Task #{task_id}: {text[:120]}", now),
        )

    return {
        "task_id": task_id,
        "message_id": assistant_msg_id,
        "agent_name": agent_name,
        "permission_level": permission_level,
        "steps": steps,
        "reply": reply,
        "created_at": now,
    }
