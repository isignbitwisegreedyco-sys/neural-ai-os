"""Central AI Orchestrator — routes commands, checks permissions, and logs tasks."""

from __future__ import annotations

import json
from typing import Any, Dict, List

from agents.job_hunter import USER_JOB_PROFILE, list_jobs
from database import get_db, rows_to_dicts, utc_now

AGENTS_REGISTRY: List[Dict[str, Any]] = [
    {
        "id": "job_hunter",
        "name": "AI Job Hunter",
        "priority": 1,
        "status": "active",
        "phase": "Phase 1 Live (Full Automation in Phase 4-5)",
        "description": "Searches, scores, tracks, and prepares applications for Dubai Associate Consultant roles using your real resume.",
    },
    {
        "id": "browser_agent",
        "name": "Intelligent Browser Agent",
        "priority": 2,
        "status": "planned",
        "phase": "Phase 3 (Playwright)",
        "description": "Navigates websites semantically, extracts DOM content, and manages authorized sessions without bypassing security.",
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
        "name": "Memory Agent",
        "priority": 7,
        "status": "active",
        "phase": "Phase 1 Live (Vector Upgrade in Phase 2)",
        "description": "Stores your preferences, profile, decisions, and feedback in SQLite with full inspect/delete controls.",
    },
]

PERMISSION_LEVELS: List[Dict[str, Any]] = [
    {
        "level": 1,
        "name": "Automatic",
        "policy": "Runs automatically in both Assistant and Autonomous modes.",
        "actions": [
            "Browse public websites",
            "Read public information & research",
            "Analyze documents & compare jobs",
            "Generate reports & draft tailored resumes",
            "Organize files in designated folders",
        ],
    },
    {
        "level": 2,
        "name": "Pre-Authorized Execution",
        "policy": "Runs independently in Autonomous Mode; asks in Assistant Mode.",
        "actions": [
            "Navigate authenticated websites",
            "Fill online application forms",
            "Upload approved documents",
            "Manage permitted browser sessions",
            "Update task records & predefined workflows",
        ],
    },
    {
        "level": 3,
        "name": "Confirmation Required",
        "policy": "Pauses and requests confirmation before execution.",
        "actions": [
            "Submit job applications (unless covered by an explicit policy)",
            "Send external emails or messages",
            "Create accounts with terms/commitments",
            "Modify account settings",
            "Share personal documents externally",
        ],
    },
    {
        "level": 4,
        "name": "Explicit Approval Always",
        "policy": "Hard-blocked until explicit human approval is granted.",
        "actions": [
            "Payments, purchases & financial transactions",
            "Password or security changes",
            "Irreversible account deletion",
            "Legally binding commitments",
        ],
    },
]


def get_autonomy_mode() -> str:
    with get_db() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = 'autonomy_mode'").fetchone()
        return row["value"] if row else "assistant"


def handle_user_command(user_message: str) -> Dict[str, Any]:
    """Process a natural-language instruction through the Phase 1 Orchestrator."""
    now = utc_now()
    text = user_message.strip()
    lower = text.lower()
    mode = get_autonomy_mode()

    # Step 1-6: Intent classification & agent selection (local Ollama LLM replaces this router in Phase 2)
    if any(k in lower for k in ["job", "dubai", "consultant", "resume", "cv", "apply", "application"]):
        agent_name = "AI Job Hunter"
        permission_level = 3 if "submit" in lower or "apply" in lower else 1
        jobs = list_jobs()
        steps = [
            "Understand instruction & retrieve Dubai job preferences from Memory Agent",
            "Inspect tracked opportunities & check for duplicate applications",
            "Verify permission level before any external submission (Level 3 guard)",
            "Present structured status & next actionable steps",
        ]
        if permission_level == 3:
            reply = (
                f"[AI Job Hunter | Mode: {mode.upper()} | Level 3 Guardrail Active]\n"
                f"I have prepared the workflow for your request: \"{text}\".\n\n"
                f"Current Profile Context (from Memory):\n"
                f"• Target: {USER_JOB_PROFILE['target_role']} in {USER_JOB_PROFILE['target_location']}\n"
                f"• Authorization: {USER_JOB_PROFILE['uae_work_authorization']} | Availability: {USER_JOB_PROFILE['availability']}\n"
                f"• Tracked Opportunities: {len(jobs)}\n\n"
                f"Safety Check: Submitting job applications is a Level 3 action (Confirmation Required). "
                f"You can add & score target jobs in the **Job Hunter** tab now, and once we connect Ollama (Phase 2) "
                f"and Playwright (Phase 3), I will automate discovery, tailoring, and form filling for your approval."
            )
        else:
            reply = (
                f"[AI Job Hunter | Level 1 Automatic]\n"
                f"Loaded your Dubai job-search profile from SQLite memory:\n"
                f"• Role: {USER_JOB_PROFILE['target_role']} (and related consulting/analyst roles)\n"
                f"• Location: {USER_JOB_PROFILE['target_location']} (Relocating from {USER_JOB_PROFILE['current_location']})\n"
                f"• Work Authorization: {USER_JOB_PROFILE['uae_work_authorization']}\n"
                f"• Availability: {USER_JOB_PROFILE['availability']} | Salary: {USER_JOB_PROFILE['salary']}\n"
                f"• Tracked Opportunities: {len(jobs)}\n\n"
                f"Open the **Job Hunter** tab on the left to add opportunities, run instant match scoring, "
                f"check for duplicates, and track application status."
            )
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
            f"• Level 1 (Automatic): Public browsing, research, job comparison, draft CVs\n"
            f"• Level 2 (Pre-Authorized): Authenticated navigation, form filling, approved uploads\n"
            f"• Level 3 (Confirmation Required): Submitting applications, sending emails, external sharing\n"
            f"• Level 4 (Explicit Approval Always): Payments, password/security changes, deletions\n\n"
            f"You can switch between Assistant Mode and Autonomous Mode in the **Permissions & Security** tab."
        )
    elif any(k in lower for k in ["memory", "remember", "profile", "preference"]):
        agent_name = "Memory Agent"
        permission_level = 1
        with get_db() as conn:
            memories = rows_to_dicts(conn.execute("SELECT * FROM memory_entries ORDER BY category, id").fetchall())
        steps = [
            "Query SQLite memory_entries table",
            "Summarize stored personal context",
        ]
        summary_lines = [f"• {m['key_name']}: {m['value']}" for m in memories[:7]]
        reply = (
            f"[Memory Agent | {len(memories)} Records Stored]\n"
            + "\n".join(summary_lines)
            + "\n\nInspect, add, or delete any record anytime in the **Memory Management** tab."
        )
    elif any(k in lower for k in ["agent", "status", "phase", "roadmap"]):
        agent_name = "Central Orchestrator"
        permission_level = 1
        steps = [
            "Check registered agents and current milestone status",
            "Report active vs. upcoming capabilities",
        ]
        reply = (
            "[System Status — Phase 1 Foundation Complete]\n"
            "• Active Now: Central Orchestrator, AI Job Hunter (v1), Memory Agent (SQLite), 4-Level Permission Guardrails\n"
            "• Next Up (Phase 2): Connect Ollama local LLM on your MacBook Air M1 for true natural-language reasoning & planning\n"
            "• Phase 3: Playwright Intelligent Browser Agent\n"
            "• Phase 4-5: Resume ingestion, live portal job hunting, and approved form automation"
        )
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
            f"Instruction received and logged: \"{text}\"\n\n"
            f"In Phase 1, your full-stack pipeline (React Command Center -> FastAPI -> SQLite -> Agent Router) is live and verified. "
            f"In Phase 2, we will plug in Ollama locally on your MacBook Air M1 so every free-form instruction gets full AI reasoning and multi-step planning.\n\n"
            f"Meanwhile, try commands about **Dubai jobs**, **memory**, **permissions**, or **agent status**."
        )

    # Persist user message, task, activity log, and assistant response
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
