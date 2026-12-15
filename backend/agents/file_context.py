"""File Upload, Pasted Context, and Authorized Local Computer File Access."""

from __future__ import annotations

import os
import re
from typing import Any, Dict, List, Optional

from database import UPLOADS_DIR, get_db, rows_to_dicts, utc_now

SKIP_DIRS = {".git", "node_modules", ".venv", "venv", "__pycache__", ".vite", "dist"}


def _safe_filename(name: str) -> str:
    base = os.path.basename(name).strip() or "uploaded_file.txt"
    return re.sub(r"[^a-zA-Z0-9._-]", "_", base)


def extract_text_from_path(filepath: str, filename: str) -> str:
    """Extract readable text from PDF, DOCX, or plain-text/code files."""
    ext = os.path.splitext(filename.lower())[1]

    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(filepath)
        pages = [(page.extract_text() or "").strip() for page in reader.pages]
        return "\n\n".join(p for p in pages if p)[:80000]

    if ext == ".docx":
        import docx

        document = docx.Document(filepath)
        parts = [p.text.strip() for p in document.paragraphs if p.text.strip()]
        for table in document.tables:
            for row in table.rows:
                row_txt = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_txt:
                    parts.append(row_txt)
        return "\n".join(parts)[:80000]

    with open(filepath, "rb") as f:
        raw = f.read(120000)
    return raw.decode("utf-8", errors="replace")[:80000]


def save_uploaded_file(
    filename: str,
    content_bytes: bytes,
    doc_type: str = "context",
    is_resume: bool = False,
) -> Dict[str, Any]:
    """Persist an uploaded file, extract its text, and register it in SQLite."""
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    safe_name = _safe_filename(filename)
    timestamp = utc_now().replace(":", "-").replace(".", "-")
    stored_path = os.path.join(UPLOADS_DIR, f"{timestamp}_{safe_name}")

    with open(stored_path, "wb") as f:
        f.write(content_bytes)

    try:
        extracted = extract_text_from_path(stored_path, safe_name)
    except Exception as exc:
        extracted = f"[File saved, but automatic text extraction returned: {exc}]"

    auto_resume = is_resume or ("resume" in safe_name.lower()) or ("cv" in safe_name.lower())
    now = utc_now()

    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO documents (filename, doc_type, file_path, char_count, extracted_text, is_resume, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (safe_name, doc_type, stored_path, len(extracted), extracted, 1 if auto_resume else 0, now),
        )
        doc_id = cur.lastrowid

        if auto_resume:
            preview = " ".join(extracted.split())[:300]
            conn.execute(
                """
                INSERT INTO memory_entries (category, key_name, value, updated_at)
                VALUES ('resume', 'Active Resume File', ?, ?)
                ON CONFLICT(key_name) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (f"{safe_name} ({len(extracted)} chars extracted): {preview}", now),
            )

        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Memory Agent', 'Uploaded Document', 1, 'success', ?, ?)
            """,
            (f"Ingested '{safe_name}' ({len(extracted)} chars, resume={auto_resume})", now),
        )
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        return dict(row)


def save_pasted_context(title: str, content: str, is_resume: bool = False) -> Dict[str, Any]:
    """Store pasted text or profile details directly as agent context."""
    now = utc_now()
    clean_title = title.strip() or "Pasted Context"
    clean_content = content.strip()
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO documents (filename, doc_type, file_path, char_count, extracted_text, is_resume, created_at)
            VALUES (?, 'pasted_context', '', ?, ?, ?, ?)
            """,
            (clean_title, len(clean_content), clean_content, 1 if is_resume else 0, now),
        )
        doc_id = cur.lastrowid
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Memory Agent', 'Saved Pasted Context', 1, 'success', ?, ?)
            """,
            (f"Saved context '{clean_title}' ({len(clean_content)} chars)", now),
        )
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        return dict(row)


def list_documents() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT id, filename, doc_type, char_count, is_resume, created_at,
                   substr(extracted_text, 1, 400) AS preview
            FROM documents
            ORDER BY id DESC
            """
        ).fetchall()
        return rows_to_dicts(rows)


def delete_document(doc_id: int) -> bool:
    now = utc_now()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if not row:
            return False
        if row["file_path"] and os.path.isfile(row["file_path"]):
            try:
                os.remove(row["file_path"])
            except OSError:
                pass
        conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Memory Agent', 'Deleted Document', 2, 'success', ?, ?)
            """,
            (f"Removed '{row['filename']}'", now),
        )
        return True


# ---------- Authorized Local Computer File Access ----------


def list_authorized_folders() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM authorized_folders ORDER BY id ASC").fetchall()
        return rows_to_dicts(rows)


def add_authorized_folder(folder_path: str, label: str = "") -> Dict[str, Any]:
    expanded = os.path.realpath(os.path.expanduser(folder_path.strip()))
    if not os.path.isdir(expanded):
        raise ValueError(f"Folder does not exist on this Mac: {expanded}")
    now = utc_now()
    clean_label = label.strip() or os.path.basename(expanded) or expanded
    with get_db() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO authorized_folders (folder_path, label, created_at)
            VALUES (?, ?, ?)
            """,
            (expanded, clean_label, now),
        )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Central Orchestrator', 'Authorized Local Folder', 2, 'success', ?, ?)
            """,
            (f"Granted access to {expanded}", now),
        )
        row = conn.execute(
            "SELECT * FROM authorized_folders WHERE folder_path = ?", (expanded,)
        ).fetchone()
        return dict(row)


def remove_authorized_folder(folder_id: int) -> bool:
    now = utc_now()
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM authorized_folders WHERE id = ?", (folder_id,)
        ).fetchone()
        if not row:
            return False
        conn.execute("DELETE FROM authorized_folders WHERE id = ?", (folder_id,))
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Central Orchestrator', 'Revoked Local Folder', 2, 'success', ?, ?)
            """,
            (f"Revoked access to {row['folder_path']}", now),
        )
        return True


def is_path_authorized(target_path: str) -> bool:
    resolved = os.path.realpath(os.path.expanduser(target_path))
    folders = list_authorized_folders()
    for f in folders:
        root = os.path.realpath(f["folder_path"])
        if resolved == root or resolved.startswith(root + os.sep):
            return True
    return False


def browse_local_folder(folder_path: str) -> Dict[str, Any]:
    resolved = os.path.realpath(os.path.expanduser(folder_path))
    if not is_path_authorized(resolved):
        raise PermissionError("Access denied: folder is outside your authorized Mac folders.")
    if not os.path.isdir(resolved):
        raise FileNotFoundError(f"Directory not found: {resolved}")

    entries: List[Dict[str, Any]] = []
    for name in sorted(os.listdir(resolved)):
        if name in SKIP_DIRS or name.startswith("."):
            continue
        full = os.path.join(resolved, name)
        is_dir = os.path.isdir(full)
        size = 0 if is_dir else (os.path.getsize(full) if os.path.exists(full) else 0)
        entries.append(
            {
                "name": name,
                "path": full,
                "is_dir": is_dir,
                "size": size,
            }
        )
        if len(entries) >= 100:
            break

    return {"path": resolved, "entries": entries}


def read_local_file(file_path: str, ingest_to_context: bool = False) -> Dict[str, Any]:
    resolved = os.path.realpath(os.path.expanduser(file_path))
    if not is_path_authorized(resolved):
        raise PermissionError("Access denied: file is outside your authorized Mac folders.")
    if not os.path.isfile(resolved):
        raise FileNotFoundError(f"File not found: {resolved}")

    filename = os.path.basename(resolved)
    text = extract_text_from_path(resolved, filename)
    now = utc_now()

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Memory Agent', 'Read Local Mac File', 1, 'success', ?, ?)
            """,
            (f"Read authorized file: {resolved} ({len(text)} chars)", now),
        )

    ingested_doc: Optional[Dict[str, Any]] = None
    if ingest_to_context:
        ingested_doc = save_pasted_context(
            title=f"Local: {filename}",
            content=text,
            is_resume=("resume" in filename.lower() or "cv" in filename.lower()),
        )

    return {
        "filename": filename,
        "path": resolved,
        "char_count": len(text),
        "content": text[:15000],
        "ingested": ingested_doc is not None,
    }
