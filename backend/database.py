"""SQLite persistence layer for the Personal Autonomous AI Agent (Neural AI OS)."""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Generator, List


def _resolve_data_dir() -> str:
    """Use backend/data locally, falling back to /tmp on read-only serverless runtimes."""
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    if (
        os.getenv("VERCEL") == "1"
        or bool(os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
        or not os.access(backend_dir, os.W_OK)
    ):
        return os.path.join(tempfile.gettempdir(), "neural_ai_os_data")
    return os.path.join(backend_dir, "data")


DATA_DIR = _resolve_data_dir()
UPLOADS_DIR = os.path.join(DATA_DIR, "uploads")
SCREENSHOTS_DIR = os.path.join(DATA_DIR, "screenshots")
WORKSPACE_PROJECTS_DIR = os.path.join(DATA_DIR, "workspace_projects")
DB_PATH = os.path.join(DATA_DIR, "agent.db")
DEFAULT_AUTHORIZED_FOLDER = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = {row[1] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db() -> None:
    """Create tables if they do not exist, migrate columns, and seed initial defaults."""
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    os.makedirs(SCREENSHOTS_DIR, exist_ok=True)
    os.makedirs(WORKSPACE_PROJECTS_DIR, exist_ok=True)

    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                agent_name TEXT DEFAULT 'Central Orchestrator',
                task_id INTEGER,
                thinking_trace TEXT DEFAULT '',
                skill_used TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                agent_name TEXT NOT NULL,
                permission_level INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'completed',
                steps_json TEXT DEFAULT '[]',
                result_summary TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS activity_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                agent_name TEXT NOT NULL,
                action TEXT NOT NULL,
                permission_level INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'success',
                details TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS memory_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category TEXT NOT NULL,
                key_name TEXT NOT NULL UNIQUE,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS skills (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'General',
                description TEXT NOT NULL,
                system_prompt TEXT NOT NULL,
                tools_json TEXT DEFAULT '[]',
                is_active INTEGER NOT NULL DEFAULT 1,
                source TEXT NOT NULL DEFAULT 'builtin',
                usage_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS knowledge_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                source_type TEXT NOT NULL DEFAULT 'web',
                source_ref TEXT DEFAULT '',
                summary TEXT NOT NULL,
                content TEXT NOT NULL,
                tags TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS job_applications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                company TEXT NOT NULL,
                location TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'Manual',
                sponsorship_note TEXT DEFAULT 'Check sponsorship',
                match_score INTEGER NOT NULL DEFAULT 0,
                match_reasons TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'saved',
                notes TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(title, company, location)
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                doc_type TEXT NOT NULL DEFAULT 'context',
                file_path TEXT DEFAULT '',
                char_count INTEGER NOT NULL DEFAULT 0,
                extracted_text TEXT NOT NULL DEFAULT '',
                is_resume INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS authorized_folders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                folder_path TEXT NOT NULL UNIQUE,
                label TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS browser_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                url TEXT NOT NULL,
                page_title TEXT DEFAULT '',
                extracted_summary TEXT DEFAULT '',
                detected_fields_json TEXT DEFAULT '[]',
                screenshot_filename TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'completed',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS evolutions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                prompt TEXT NOT NULL,
                target_file TEXT NOT NULL,
                summary TEXT NOT NULL,
                code_patch TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'proposed',
                git_commit TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS referrals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER,
                company TEXT NOT NULL,
                role_title TEXT NOT NULL,
                referrer_name TEXT DEFAULT 'Hiring Team / Referrer',
                referrer_email TEXT DEFAULT '',
                post_context TEXT DEFAULT '',
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'drafted',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        # Safe migrations for existing databases
        _ensure_column(conn, "messages", "thinking_trace", "TEXT DEFAULT ''")
        _ensure_column(conn, "messages", "skill_used", "TEXT DEFAULT ''")
        _ensure_column(conn, "job_applications", "source_url", "TEXT DEFAULT ''")
        _ensure_column(conn, "job_applications", "details_json", "TEXT DEFAULT '{}'")

        now = utc_now()
        default_settings = [
            ("autonomy_mode", "assistant"),
            ("llm_mode", "auto"),
            ("llm_provider", "Hybrid Neural Router (Ollama Llama + Gemini API)"),
            ("ollama_model", "llama3.2"),
            ("gemini_model", "gemini-2.5-flash"),
            ("target_location", "Worldwide / Remote"),
            ("target_role", "Any Role"),
            ("browser_engine", "Playwright Chromium + DuckDuckGo Search + Copilot"),
        ]
        for key, value in default_settings:
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
                (key, value, now),
            )

        conn.execute(
            """
            INSERT OR IGNORE INTO authorized_folders (folder_path, label, created_at)
            VALUES (?, ?, ?)
            """,
            (DEFAULT_AUTHORIZED_FOLDER, "Neural AI OS Workspace", now),
        )

        default_memories = [
            ("job_preferences", "Target Location", "Worldwide / Remote (configurable for any city or country)"),
            ("job_preferences", "Target Role", "Any Role (configurable in Job Hunter profile)"),
            ("job_preferences", "Work Authorization", "Configurable per user"),
            ("job_preferences", "Availability", "Immediate"),
            ("job_preferences", "Salary Expectation", "Negotiable"),
            ("system_rules", "Resume Integrity", "Never invent qualifications, experience, or achievements"),
            ("system_rules", "Security Policy", "Never bypass CAPTCHA, MFA, or website security controls"),
        ]
        for category, key_name, value in default_memories:
            conn.execute(
                "INSERT OR IGNORE INTO memory_entries (category, key_name, value, updated_at) VALUES (?, ?, ?, ?)",
                (category, key_name, value, now),
            )

        builtin_skills = [
            (
                "opus-deep-think",
                "Opus Deep Thinker",
                "Reasoning",
                "First-principles decomposition, edge-case auditing, and structured multi-angle synthesis.",
                "Think step-by-step from first principles. Break complex problems into sub-problems, verify assumptions, surface trade-offs and edge cases, and deliver a crisp, authoritative final answer.",
                ["deep_think", "memory", "knowledge"],
                1,
            ),
            (
                "claude-code-architect",
                "Code & App Architect",
                "Coding",
                "Production-grade full-stack engineering (Python, FastAPI, React, Tailwind, SQLite) with clean tests.",
                "Write clean, modular, production-ready code with clear error handling, type hints, and security best practices. Prefer complete working implementations over pseudo-code.",
                ["code_sandbox", "self_evolve", "files"],
                1,
            ),
            (
                "comet-web-researcher",
                "Comet & Atlas Web Researcher",
                "Browsing",
                "Live web search, multi-page browsing, fact extraction, and cited synthesis like Comet/Atlas.",
                "Search the live web, inspect primary pages, extract concrete facts and URLs, and synthesize findings with clear source attribution.",
                ["web_search", "browse_webpage", "ask_page"],
                1,
            ),
            (
                "skill-forger",
                "Autonomous Skill Developer",
                "Learning",
                "Learns from any webpage, file, or workflow and crystallizes it into a reusable Skill.",
                "Distill workflows, best practices, and domain rules from user inputs, files, or browsed pages into reusable, structured Skills and Knowledge Base entries.",
                ["learn_knowledge", "create_skill"],
                1,
            ),
            (
                "commercial-strategist",
                "Commercial Product Strategist",
                "Business",
                "GTM strategy, SaaS pricing, unit economics, competitive moats, and executive memos.",
                "Analyze commercial viability, pricing tiers, customer acquisition, and operational execution with concrete numbers and actionable next steps.",
                ["web_search", "memory"],
                0,
            ),
            (
                "global-job-hunter",
                "Global Career & Job Strategist",
                "Career",
                "ATS optimization, hidden job radar, warm referrals, and tailored outreach.",
                "Match opportunities strictly to the user's verified resume and profile. Draft concise, high-signal outreach and never fabricate qualifications.",
                ["job_hunter", "browser_autofill"],
                1,
            ),
        ]
        for slug, name, category, desc, sys_prompt, tools, active in builtin_skills:
            conn.execute(
                """
                INSERT OR IGNORE INTO skills
                    (slug, name, category, description, system_prompt, tools_json, is_active, source, usage_count, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'builtin', 0, ?, ?)
                """,
                (slug, name, category, desc, sys_prompt, json.dumps(tools), active, now, now),
            )

        count = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        if count == 0:
            conn.execute(
                """
                INSERT INTO messages (role, content, agent_name, thinking_trace, skill_used, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    "assistant",
                    (
                        "Welcome to Neural AI OS — your commercial-grade Personal Autonomous AI.\n\n"
                        "Built to browse, learn, think, code, and execute:\n"
                        "• AI Chat — Opus-style Deep Think reasoning, active Skills, and Local Llama + Gemini API routing\n"
                        "• AI Browser — Edge/Chrome/Comet/Atlas-style web search, live page reader, Page Copilot & form auto-fill\n"
                        "• Skills & Learn — Develop reusable Claude/Opus-grade skills and build your Knowledge Base from any URL or file\n"
                        "• Code & Evolve — Run Python code in your workspace, inspect system health, and self-evolve new features\n"
                        "• Job Hunter — Global role matching, Hidden Jobs Radar, Apply-with-Me & Warm Referrals"
                    ),
                    "Central Orchestrator",
                    "Initialized Neural AI OS with 6 built-in skills, SQLite memory, live web search, and hybrid LLM routing.",
                    "opus-deep-think",
                    now,
                ),
            )


@contextmanager
def get_db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def rows_to_dicts(rows: List[sqlite3.Row]) -> List[Dict[str, Any]]:
    return [dict(row) for row in rows]
