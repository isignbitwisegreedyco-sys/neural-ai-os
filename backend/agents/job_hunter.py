"""Agent 1: AI Job Hunter (Phase 1 Foundation Module)."""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from database import get_db, rows_to_dicts, utc_now

USER_JOB_PROFILE: Dict[str, Any] = {
    "target_location": "Dubai, UAE",
    "target_role": "Associate Consultant",
    "related_roles": [
        "Junior Consultant",
        "Business Analyst",
        "Management Consultant",
        "Strategy Analyst",
        "Operations Analyst",
        "Advisory Associate",
    ],
    "salary": "Negotiable",
    "uae_work_authorization": "Requires sponsorship",
    "availability": "Immediate",
    "current_location": "India",
    "open_to_relocation": True,
    "supported_portals": [
        "LinkedIn",
        "Indeed",
        "Glassdoor",
        "GulfTalent",
        "Bayt",
        "Naukrigulf",
        "Company Career Portals",
    ],
}


def score_job_opportunity(
    title: str, location: str, sponsorship_note: str = "", notes: str = ""
) -> Tuple[int, str]:
    """Transparent rule-based fit scoring for Phase 1 (before Ollama LLM scoring in Phase 2)."""
    score = 35
    reasons: List[str] = []

    title_l = title.lower()
    loc_l = location.lower()
    spon_l = sponsorship_note.lower()
    notes_l = notes.lower()

    if "associate consultant" in title_l:
        score += 30
        reasons.append("Exact target role match (Associate Consultant)")
    elif any(
        kw in title_l
        for kw in ["consultant", "analyst", "advisory", "associate", "strategy", "operations"]
    ):
        score += 20
        reasons.append("Strong related consulting/analyst role match")
    else:
        reasons.append("Outside core Associate Consultant keywords — review JD")

    if "dubai" in loc_l:
        score += 20
        reasons.append("Exact target city (Dubai, UAE)")
    elif "uae" in loc_l or "abu dhabi" in loc_l or "remote" in loc_l:
        score += 12
        reasons.append("UAE / Remote location compatible with relocation")

    if "sponsor" in spon_l or "visa" in spon_l or "relocation" in spon_l:
        if "no sponsor" in spon_l or "uae nationals only" in spon_l or "local only" in spon_l:
            score -= 25
            reasons.append("Warning: Sponsorship may not be offered")
        else:
            score += 15
            reasons.append("Visa sponsorship / relocation mentioned")
    elif "immediate" in notes_l:
        score += 5
        reasons.append("Matches immediate availability")

    score = max(0, min(100, score))
    return score, " | ".join(reasons)


def list_jobs() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM job_applications ORDER BY match_score DESC, id DESC"
        ).fetchall()
        return rows_to_dicts(rows)


def add_job(
    title: str,
    company: str,
    location: str,
    source: str = "Manual",
    sponsorship_note: str = "Verify visa sponsorship",
    notes: str = "",
) -> Dict[str, Any]:
    """Add a job opportunity, compute relevance score, and prevent duplicates."""
    now = utc_now()
    score, reasons = score_job_opportunity(title, location, sponsorship_note, notes)

    with get_db() as conn:
        existing = conn.execute(
            """
            SELECT * FROM job_applications
            WHERE lower(title) = lower(?) AND lower(company) = lower(?) AND lower(location) = lower(?)
            """,
            (title.strip(), company.strip(), location.strip()),
        ).fetchone()
        if existing:
            return {"duplicate": True, "job": dict(existing)}

        cursor = conn.execute(
            """
            INSERT INTO job_applications
                (title, company, location, source, sponsorship_note, match_score, match_reasons, status, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'saved', ?, ?, ?)
            """,
            (
                title.strip(),
                company.strip(),
                location.strip(),
                source.strip() or "Manual",
                sponsorship_note.strip() or "Verify visa sponsorship",
                score,
                reasons,
                notes.strip(),
                now,
                now,
            ),
        )
        job_id = cursor.lastrowid
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                "AI Job Hunter",
                "Scored & Saved Opportunity",
                1,
                "success",
                f"{title.strip()} at {company.strip()} ({location.strip()}) — Match Score: {score}%",
                now,
            ),
        )
        row = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        return {"duplicate": False, "job": dict(row)}


def update_job_status(job_id: int, status: str, notes: str = "") -> Dict[str, Any]:
    allowed = {"saved", "tailored", "ready_for_approval", "applied", "interview", "rejected"}
    if status not in allowed:
        raise ValueError(f"Invalid status '{status}'. Must be one of {sorted(allowed)}")

    now = utc_now()
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        if not existing:
            raise LookupError("Job not found")

        new_notes = notes if notes else existing["notes"]
        conn.execute(
            "UPDATE job_applications SET status = ?, notes = ?, updated_at = ? WHERE id = ?",
            (status, new_notes, now, job_id),
        )
        perm_level = 3 if status == "applied" else 2
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                "AI Job Hunter",
                f"Updated Job Status -> {status}",
                perm_level,
                "success",
                f"{existing['title']} at {existing['company']} marked as '{status}'.",
                now,
            ),
        )
        row = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        return dict(row)
