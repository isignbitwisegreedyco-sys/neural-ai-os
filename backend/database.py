"""SQLite persistence layer for the Personal Autonomous AI Agent."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Generator, List

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
UPLOADS_DIR = os.path.join(DATA_DIR, "uploads")
SCREENSHOTS_DIR = os.path.join(DATA_DIR, "screenshots")
DB_PATH = os.path.join(DATA_DIR, "agent.db")
DEFAULT_AUTHORIZED_FOLDER = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_db() -> None:
    """Create tables if they do not exist and seed initial defaults."""
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                agent_name TEXT DEFAULT 'Central Orchestrator',
                task_id INTEGER,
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

        now = utc_now()
        default_settings = [
            ("autonomy_mode", "assistant"),
            ("llm_provider", "Neural Self-Evolve Engine (Ollama Auto-Detect)"),
            ("ollama_model", "llama3.2"),
            ("target_location", "Worldwide / Remote"),
            ("target_role", "Any Role"),
            ("browser_engine", "Playwright Chromium + HTTP Fallback"),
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

        count = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        if count == 0:
            conn.execute(
                """
                INSERT INTO messages (role, content, agent_name, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (
                    "assistant",
                    (
                        "Welcome to Neural AI OS — your commercial-grade Autonomous AI Assistant.\n\n"
                        "Everything is organized into 6 clean workspaces:\n"
                        "• Neural Chat — Give natural-language commands or attach files\n"
                        "• Self-Evolve Studio — Run live bug diagnostics, Auto-Heal, and evolve new features from a prompt\n"
                        "• Job Hunter — Open to any person, any role, anywhere worldwide (Hidden Jobs Radar, Apply-with-Me, Warm Referrals)\n"
                        "• Browser & Forms — Browse websites, detect form fields, and auto-fill safely\n"
                        "• Files & Mac — Upload PDFs/DOCX/notes or browse authorized local folders\n"
                        "• Memory & Safety — Manage memory, Assistant/Autonomous mode, and audit logs"
                    ),
                    "Central Orchestrator",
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
