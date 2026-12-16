"""Cloud Neural Brain powered by Google Gemini API (zero extra dependencies)."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, Optional

from agents.ollama_brain import _build_system_context
from database import get_db


def _get_gemini_config() -> Dict[str, str]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = "gemini-2.5-flash"
    with get_db() as conn:
        if not api_key:
            row = conn.execute("SELECT value FROM settings WHERE key = 'gemini_api_key'").fetchone()
            if row and row["value"].strip():
                api_key = row["value"].strip()
        mrow = conn.execute("SELECT value FROM settings WHERE key = 'gemini_model'").fetchone()
        if mrow and mrow["value"].strip():
            model = mrow["value"].strip()
    return {"api_key": api_key, "model": model}


def is_gemini_configured() -> bool:
    return bool(_get_gemini_config()["api_key"])


def generate_gemini_reply(
    user_message: str,
    skill_slug: str = "",
    thinking_mode: str = "deep",
    extra_context: str = "",
    include_local_context: bool = True,
    api_key_override: str = "",
) -> Optional[Dict[str, Any]]:
    """Query Google Gemini generateContent API. Returns None if unconfigured or on error."""
    if include_local_context:
        cfg = _get_gemini_config()
    else:
        cfg = {"api_key": os.environ.get("GEMINI_API_KEY", "").strip(), "model": "gemini-2.5-flash"}
    api_key = api_key_override.strip() or cfg["api_key"]
    model = cfg["model"]
    if not api_key:
        return None

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "system_instruction": {
            "parts": [
                {
                    "text": _build_system_context(
                        skill_slug, thinking_mode, extra_context, include_local_context=include_local_context
                    )
                }
            ]
        },
        "contents": [{"role": "user", "parts": [{"text": user_message}]}],
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            if resp.status != 200:
                return None
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        candidates = data.get("candidates") or []
        if not candidates:
            return None
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts).strip()
        if not text:
            return None
        return {"model": model, "reply": text}
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError):
        return None
