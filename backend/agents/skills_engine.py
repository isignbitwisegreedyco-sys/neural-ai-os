"""Skills & Knowledge Engine — Opus/Claude-style reusable skills and autonomous learning."""

from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional

from database import get_db, rows_to_dicts, utc_now


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:48] or "custom-skill"


def list_skills() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM skills ORDER BY is_active DESC, source ASC, usage_count DESC, id ASC"
        ).fetchall()
    items = []
    for r in rows_to_dicts(rows):
        try:
            r["tools"] = json.loads(r.get("tools_json") or "[]")
        except Exception:
            r["tools"] = []
        items.append(r)
    return items


def get_skill_by_slug(slug: str) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM skills WHERE slug = ?", (slug.strip(),)).fetchone()
    if not row:
        return None
    d = dict(row)
    try:
        d["tools"] = json.loads(d.get("tools_json") or "[]")
    except Exception:
        d["tools"] = []
    return d


def create_skill(
    name: str,
    description: str,
    system_prompt: str,
    category: str = "Custom",
    tools: Optional[List[str]] = None,
    source: str = "user",
) -> Dict[str, Any]:
    now = utc_now()
    base_slug = _slugify(name)
    slug = base_slug
    with get_db() as conn:
        idx = 2
        while conn.execute("SELECT 1 FROM skills WHERE slug = ?", (slug,)).fetchone():
            slug = f"{base_slug}-{idx}"
            idx += 1

        conn.execute(
            """
            INSERT INTO skills
                (slug, name, category, description, system_prompt, tools_json, is_active, source, usage_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, ?, ?)
            """,
            (
                slug,
                name.strip(),
                category.strip() or "Custom",
                description.strip(),
                system_prompt.strip(),
                json.dumps(tools or ["deep_think", "memory"]),
                source,
                now,
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Skills Engine', 'Created Skill', 1, 'success', ?, ?)
            """,
            (f"Developed skill '{name}' ({slug})", now),
        )
        row = conn.execute("SELECT * FROM skills WHERE slug = ?", (slug,)).fetchone()
    return dict(row)


def toggle_skill(skill_id: int, is_active: Optional[bool] = None) -> Dict[str, Any]:
    now = utc_now()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM skills WHERE id = ?", (skill_id,)).fetchone()
        if not row:
            raise LookupError("Skill not found")
        next_val = (1 if is_active else 0) if is_active is not None else (0 if row["is_active"] else 1)
        conn.execute(
            "UPDATE skills SET is_active = ?, updated_at = ? WHERE id = ?",
            (next_val, now, skill_id),
        )
        updated = conn.execute("SELECT * FROM skills WHERE id = ?", (skill_id,)).fetchone()
    return dict(updated)


def delete_skill(skill_id: int) -> bool:
    with get_db() as conn:
        cur = conn.execute("DELETE FROM skills WHERE id = ? AND source != 'builtin'", (skill_id,))
        return cur.rowcount > 0


def increment_skill_usage(slug: str) -> None:
    if not slug:
        return
    with get_db() as conn:
        conn.execute(
            "UPDATE skills SET usage_count = usage_count + 1, updated_at = ? WHERE slug = ?",
            (utc_now(), slug),
        )


def list_knowledge() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM knowledge_items ORDER BY id DESC LIMIT 100").fetchall()
    return rows_to_dicts(rows)


def _summarize_for_knowledge(title: str, content: str) -> Dict[str, str]:
    """Produce a concise structured summary and tags without requiring external APIs."""
    cleaned = re.sub(r"\s+", " ", content).strip()
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", cleaned) if len(s.strip()) > 20]
    summary = " ".join(sentences[:4])[:650] if sentences else cleaned[:650]

    words = re.findall(r"\b[A-Za-z][A-Za-z0-9+#.-]{2,18}\b", f"{title} {cleaned[:1200]}")
    stop = {
        "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
        "have", "has", "will", "your", "you", "can", "into", "about", "not", "but",
        "all", "use", "using", "how", "what", "when", "where", "which", "http", "https",
    }
    freq: Dict[str, int] = {}
    for w in words:
        lw = w.lower()
        if lw not in stop and not lw.isdigit():
            freq[lw] = freq.get(lw, 0) + 1
    top_tags = [k for k, _ in sorted(freq.items(), key=lambda x: (-x[1], x[0]))[:6]]
    return {"summary": summary, "tags": ", ".join(top_tags)}


def learn_from_content(
    title: str,
    content: str,
    source_type: str = "web",
    source_ref: str = "",
    auto_build_skill: bool = False,
) -> Dict[str, Any]:
    """Store learned knowledge in SQLite and optionally forge a reusable Skill from it."""
    now = utc_now()
    meta = _summarize_for_knowledge(title, content)
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO knowledge_items (title, source_type, source_ref, summary, content, tags, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                title.strip()[:200],
                source_type.strip(),
                source_ref.strip()[:500],
                meta["summary"],
                content[:30000],
                meta["tags"],
                now,
            ),
        )
        kid = cur.lastrowid
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES ('Skills Engine', 'Learned Knowledge', 1, 'success', ?, ?)
            """,
            (f"Learned '{title[:80]}' from {source_type}", now),
        )
        item = dict(conn.execute("SELECT * FROM knowledge_items WHERE id = ?", (kid,)).fetchone())

    created_skill = None
    if auto_build_skill:
        skill_name = f"{title[:42].strip()} Specialist"
        sys_prompt = (
            f"Apply learned domain expertise from '{title}' ({source_ref or source_type}). "
            f"Key principles: {meta['summary']}"
        )
        created_skill = create_skill(
            name=skill_name,
            description=f"Auto-learned skill from {source_type}: {meta['summary'][:140]}",
            system_prompt=sys_prompt,
            category="Learned",
            tools=["deep_think", "knowledge", "web_search"],
            source="learned",
        )

    return {"knowledge": item, "skill": created_skill}


def delete_knowledge(item_id: int) -> bool:
    with get_db() as conn:
        cur = conn.execute("DELETE FROM knowledge_items WHERE id = ?", (item_id,))
        return cur.rowcount > 0
