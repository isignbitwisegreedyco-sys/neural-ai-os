"""Code & Build Studio — Safe workspace script execution and file creation."""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from typing import Any, Dict, List

from database import WORKSPACE_PROJECTS_DIR, get_db, utc_now


def list_workspace_files() -> List[Dict[str, Any]]:
    os.makedirs(WORKSPACE_PROJECTS_DIR, exist_ok=True)
    items: List[Dict[str, Any]] = []
    for name in sorted(os.listdir(WORKSPACE_PROJECTS_DIR)):
        full = os.path.join(WORKSPACE_PROJECTS_DIR, name)
        if os.path.isfile(full):
            items.append(
                {
                    "filename": name,
                    "size_bytes": os.path.getsize(full),
                    "path": full,
                }
            )
    return items


def run_python_sandbox(code: str, filename: str = "") -> Dict[str, Any]:
    """Execute Python code in an isolated temp/workspace file with a 10s timeout."""
    os.makedirs(WORKSPACE_PROJECTS_DIR, exist_ok=True)
    saved_path = ""
    if filename.strip():
        safe_name = os.path.basename(filename.strip())
        if not safe_name.endswith(".py"):
            safe_name += ".py"
        saved_path = os.path.join(WORKSPACE_PROJECTS_DIR, safe_name)
        with open(saved_path, "w", encoding="utf-8") as fh:
            fh.write(code)
        target_file = saved_path
        cleanup = False
    else:
        tmp = tempfile.NamedTemporaryFile(
            mode="w", suffix=".py", dir=WORKSPACE_PROJECTS_DIR, delete=False, encoding="utf-8"
        )
        tmp.write(code)
        tmp.close()
        target_file = tmp.name
        cleanup = True

    try:
        proc = subprocess.run(
            [sys.executable, target_file],
            cwd=WORKSPACE_PROJECTS_DIR,
            capture_output=True,
            text=True,
            timeout=10,
        )
        result = {
            "exit_code": proc.returncode,
            "stdout": proc.stdout[:12000],
            "stderr": proc.stderr[:6000],
            "saved_filename": os.path.basename(saved_path) if saved_path else "",
        }
    except subprocess.TimeoutExpired:
        result = {
            "exit_code": -1,
            "stdout": "",
            "stderr": "Execution timed out after 10 seconds.",
            "saved_filename": os.path.basename(saved_path) if saved_path else "",
        }
    finally:
        if cleanup and os.path.exists(target_file):
            try:
                os.remove(target_file)
            except OSError:
                pass

    now = utc_now()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Code Studio', 'Executed Python Script', 2, ?, ?, ?)
            """,
            (
                "success" if result["exit_code"] == 0 else "error",
                f"Exit {result['exit_code']} ({result['saved_filename'] or 'scratch'})",
                now,
            ),
        )
    return result
