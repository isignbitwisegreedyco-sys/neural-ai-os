"""Agent 1: AI Job Hunter — Commercial Global Engine (Any Person, Any Role, Worldwide)."""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional, Tuple

from database import get_db, rows_to_dicts, utc_now

DEFAULT_JOB_PROFILE: Dict[str, Any] = {
    "candidate_name": "",
    "candidate_email": "",
    "target_role": "Any Role",
    "target_location": "India & Worldwide / Remote",
    "india_priority": True,
    "followed_companies": "",
    "college": "",
    "skills_summary": "",
    "salary": "Negotiable",
    "work_authorization": "Open to India, remote, or visa-sponsored roles",
    "availability": "Immediate",
    "supported_portals": [
        "Official Company Portals (Greenhouse / Lever / Ashby / Workday / Zoho / Darwinbox)",
        "Employee & Founder Posts (LinkedIn / X)",
        "Listed India Boards (Naukri / Internshala / Wellfound / Indeed India)",
        "Global Remote & Career Portals (Worldwide)",
    ],
}

PROFILE_SETTING_KEYS = {
    "candidate_name": "profile_candidate_name",
    "candidate_email": "profile_candidate_email",
    "target_role": "target_role",
    "target_location": "target_location",
    "india_priority": "profile_india_priority",
    "followed_companies": "profile_followed_companies",
    "college": "profile_college",
    "skills_summary": "profile_skills_summary",
    "salary": "profile_salary",
    "work_authorization": "profile_work_authorization",
    "availability": "profile_availability",
}


def get_job_profile() -> Dict[str, Any]:
    """Load the active user's editable job profile from SQLite settings."""
    profile = dict(DEFAULT_JOB_PROFILE)
    with get_db() as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()
        settings_map = {r["key"]: r["value"] for r in rows}

    for field, setting_key in PROFILE_SETTING_KEYS.items():
        val = settings_map.get(setting_key)
        if val is not None:
            if field == "india_priority":
                profile[field] = str(val).strip().lower() not in {"false", "0", "no"}
            else:
                profile[field] = val

    return profile


def update_job_profile(updates: Dict[str, Any]) -> Dict[str, Any]:
    """Persist user-configured job profile (India-priority + global)."""
    now = utc_now()
    with get_db() as conn:
        for field, setting_key in PROFILE_SETTING_KEYS.items():
            if field in updates and updates[field] is not None:
                raw_val = updates[field]
                str_val = ("true" if raw_val else "false") if field == "india_priority" else str(raw_val).strip()
                conn.execute(
                    "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
                    (setting_key, str_val, now),
                )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                "AI Job Hunter",
                "Updated Global Job Profile",
                1,
                "success",
                f"Role: {updates.get('target_role', 'unchanged')} | Location: {updates.get('target_location', 'unchanged')}",
                now,
            ),
        )
    return get_job_profile()


def _get_active_resume() -> Dict[str, Any]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, filename, extracted_text, char_count FROM documents WHERE is_resume = 1 ORDER BY id DESC LIMIT 1"
        ).fetchone()
        if row:
            return dict(row)
    return {
        "id": None,
        "filename": "Uploaded Resume (attach in Files tab)",
        "extracted_text": "",
        "char_count": 0,
    }


def _extract_resume_snippet(resume_text: str, max_len: int = 360) -> str:
    """Pull a concise grounded highlight from the user's uploaded resume if available."""
    cleaned = " ".join((resume_text or "").split())
    if not cleaned:
        return ""
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[:max_len].rsplit(" ", 1)[0] + "..."


def score_job_opportunity(
    title: str, location: str, sponsorship_note: str = "", notes: str = "", source: str = ""
) -> Tuple[int, str]:
    """Dynamic rule-based fit scoring against the active user's profile & uploaded resume."""
    profile = get_job_profile()
    resume = _get_active_resume()

    score = 45
    reasons: List[str] = []

    title_l = title.lower()
    loc_l = location.lower()
    spon_l = sponsorship_note.lower()
    notes_l = notes.lower()
    source_l = source.lower()

    target_roles = [
        r.strip().lower()
        for r in profile.get("target_role", "").replace("/", ",").split(",")
        if r.strip() and r.strip().lower() not in {"any", "any role", "all"}
    ]
    target_locs = [
        l.strip().lower()
        for l in profile.get("target_location", "").replace("/", ",").split(",")
        if l.strip()
    ]
    any_location = not target_locs or any(
        w in target_locs for w in ["worldwide", "anywhere", "global", "any"]
    )

    # Role match
    if not target_roles:
        score += 20
        reasons.append("Open to any role matching your profile")
    elif any(r in title_l for r in target_roles):
        score += 30
        reasons.append("Exact target role match")
    else:
        role_tokens = {tok for r in target_roles for tok in r.split() if len(tok) > 2}
        if any(tok in title_l for tok in role_tokens):
            score += 18
            reasons.append("Strong related role keyword match")
        else:
            reasons.append("Adjacent role — review job description")

    # Location match
    if any_location or "remote" in loc_l or "worldwide" in loc_l or "anywhere" in loc_l:
        score += 18
        reasons.append("Matches global / remote-friendly location preference")
    elif any(l in loc_l for l in target_locs):
        score += 20
        reasons.append("Exact target location match")
    else:
        score += 6
        reasons.append("Different city — confirm relocation or remote option")

    # Resume keyword overlap
    resume_text_l = (resume.get("extracted_text") or "").lower()
    if resume_text_l:
        title_words = [w for w in title_l.replace("-", " ").split() if len(w) > 3]
        if any(w in resume_text_l for w in title_words):
            score += 10
            reasons.append("Aligns with keywords in your uploaded resume")

    # Hidden / early-bird post bonus
    if any(k in source_l for k in ["hidden", "post", "x /", "founders", "direct"]):
        score += 7
        reasons.append("Hidden / Early-Bird post (lower competition)")

    # Sponsorship / authorization check
    if "no sponsor" in spon_l or "citizens only" in spon_l or "local only" in spon_l:
        score -= 15
        reasons.append("Note: Local work authorization restriction mentioned")
    elif "sponsor" in spon_l or "visa" in spon_l or "relocation" in spon_l or "remote" in spon_l:
        score += 8
        reasons.append("Relocation / visa / remote flexibility noted")
    elif "immediate" in notes_l:
        score += 4
        reasons.append("Matches immediate availability")

    score = max(0, min(100, score))
    return score, " | ".join(reasons)


def get_hidden_job_radar(profile_override: Optional[Dict[str, Any]] = None, active_resume_name: str = "") -> Dict[str, Any]:
    """Generate live Hidden Jobs & Warm Referrer X-Ray queries for any role & location."""
    profile = profile_override if profile_override is not None else get_job_profile()
    resume_name = active_resume_name or (_get_active_resume()["filename"] if profile_override is None else "Cloud Resume")

    raw_role = (profile.get("target_role") or "Any Role").strip()
    raw_loc = (profile.get("target_location") or "India & Worldwide / Remote").strip()
    india_priority = bool(profile.get("india_priority", True))
    college = (profile.get("college") or "").strip()

    is_any_role = raw_role.lower() in {"", "any", "any role", "all"}
    is_any_loc = any(w in raw_loc.lower() for w in ["worldwide", "anywhere", "global", "any"]) or not raw_loc

    role_clause = (
        '("Software Engineer" OR "Product Analyst" OR "Associate Consultant" OR "Operations")'
        if is_any_role
        else f'"{raw_role}"'
    )
    india_loc_clause = '("India" OR "Bengaluru" OR "Hyderabad" OR "Pune" OR "Mumbai" OR "Delhi" OR "Remote India")'
    loc_clause = (
        india_loc_clause
        if (india_priority and is_any_loc)
        else ('("Remote" OR "Hiring Worldwide")' if is_any_loc else f'("{raw_loc}" OR "Remote")')
    )

    role_label = "Any Role" if is_any_role else raw_role
    loc_label = "India & Worldwide / Remote" if (india_priority and is_any_loc) else raw_loc
    alumni_part = f' OR "{college}"' if college else ""

    presets = [
        {
            "id": "official-portals-india",
            "label": f"Official Company Portals — {role_label} ({loc_label})",
            "platform": "Greenhouse / Lever / Ashby / Workday / Zoho",
            "badge": "Official Portal",
            "why": "Researches direct company career portals across India and global remote teams without job-board clutter.",
            "query": f'(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com OR site:zohorecruit.com OR site:darwinbox.in) {role_clause} {loc_clause}',
        },
        {
            "id": "employee-posts-india",
            "label": f"Employee & Founder Hiring Posts — {role_label} (LinkedIn / X)",
            "platform": "LinkedIn & X Posts",
            "badge": "First 5 Applicants",
            "why": "Finds hiring managers & team leads posting 'hiring' or 'send your resume' before roles flood public boards.",
            "query": f'(site:linkedin.com/posts OR site:x.com) ("we\'re hiring" OR "DM me" OR "send your resume" OR "email your resume") {role_clause} {loc_clause}',
        },
        {
            "id": "warm-referrers-india",
            "label": f"Employee Referral Finder ({role_label} · {loc_label})",
            "platform": "LinkedIn Referrals",
            "badge": "Warm Referral",
            "why": "Finds company employees offering referrals & alumni (excluding HR/interns) so you can ask for a referral while applying.",
            "query": f'(site:linkedin.com/posts OR site:linkedin.com/in) ("happy to refer" OR "can refer" OR "#referral"{alumni_part}) {role_clause} {loc_clause} -recruiter -HR -intern',
        },
        {
            "id": "global-and-india-boards",
            "label": f"India Listed Boards + Global Remote ({role_label})",
            "platform": "Naukri / Wellfound / Global ATS",
            "badge": "Everywhere",
            "why": "Covers Indian job boards alongside worldwide remote company career pages.",
            "query": f'(site:naukri.com OR site:internshala.com OR site:wellfound.com OR site:boards.greenhouse.io) {role_clause} ("India" OR "Remote")',
        },
    ]

    return {
        "active_resume": resume_name,
        "target_role": role_label,
        "target_location": loc_label,
        "presets": presets,
    }


def list_jobs() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM job_applications ORDER BY match_score DESC, id DESC"
        ).fetchall()
        items = rows_to_dicts(rows)
        for item in items:
            raw_details = item.get("details_json") or "{}"
            try:
                item["details"] = json.loads(raw_details) if isinstance(raw_details, str) else (raw_details or {})
            except Exception:
                item["details"] = {}
        return items


def add_job(
    title: str,
    company: str,
    location: str,
    source: str = "LinkedIn Post (Hidden)",
    sponsorship_note: str = "Verify work authorization / remote policy",
    notes: str = "",
    source_url: str = "",
    details: Optional[Dict[str, Any]] = None,
    match_score_override: Optional[int] = None,
    match_reasons_override: str = "",
) -> Dict[str, Any]:
    """Add a job opportunity, compute relevance score, and prevent duplicates."""
    now = utc_now()
    score, reasons = score_job_opportunity(title, location, sponsorship_note, notes, source)
    if match_score_override is not None:
        score = max(0, min(100, int(match_score_override)))
    if match_reasons_override.strip():
        reasons = match_reasons_override.strip()
    details_payload = json.dumps(details or {})

    with get_db() as conn:
        existing = conn.execute(
            """
            SELECT * FROM job_applications
            WHERE lower(title) = lower(?) AND lower(company) = lower(?) AND lower(location) = lower(?)
            """,
            (title.strip(), company.strip(), location.strip()),
        ).fetchone()
        if existing:
            job_dict = dict(existing)
            try:
                job_dict["details"] = json.loads(job_dict.get("details_json") or "{}")
            except Exception:
                job_dict["details"] = {}
            return {"duplicate": True, "job": job_dict}

        cursor = conn.execute(
            """
            INSERT INTO job_applications
                (title, company, location, source, sponsorship_note, match_score, match_reasons, status, notes, source_url, details_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'discovered', ?, ?, ?, ?, ?)
            """,
            (
                title.strip(),
                company.strip(),
                location.strip(),
                source.strip() or "Manual",
                sponsorship_note.strip() or "Verify work authorization",
                score,
                reasons,
                notes.strip(),
                source_url.strip(),
                details_payload,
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
        job_dict = dict(row)
        job_dict["details"] = details or {}
        return {"duplicate": False, "job": job_dict}


def update_job_status(job_id: int, status: str, notes: str = "") -> Dict[str, Any]:
    allowed = {
        "discovered",
        "saved",
        "tailored",
        "referral_sent",
        "ready_for_approval",
        "ready_to_send",
        "applied",
        "interview",
        "offer",
        "rejected",
        "skipped",
    }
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
        perm_level = 3 if status in {"applied", "referral_sent"} else 2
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


def generate_apply_draft(
    job_id: int, recipient_email: str = "", mark_applied: bool = False
) -> Dict[str, Any]:
    """Commercial 'Apply with Me' tailored application email grounded in the active user's profile & resume."""
    profile = get_job_profile()
    resume = _get_active_resume()
    now = utc_now()

    with get_db() as conn:
        row = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise LookupError("Job not found")
        job = dict(row)

    candidate_name = profile.get("candidate_name") or "Applicant"
    candidate_email = profile.get("candidate_email") or ""
    availability = profile.get("availability") or "Immediate"
    work_auth = profile.get("work_authorization") or "Open to local or remote roles"
    skills = profile.get("skills_summary") or ""
    resume_snippet = _extract_resume_snippet(resume.get("extracted_text", ""), 320)

    if skills:
        background_line = f"My background and core strengths include: {skills}."
    elif resume_snippet:
        background_line = f"Relevant highlights from my resume ({resume['filename']}): {resume_snippet}"
    else:
        background_line = (
            f"I bring relevant hands-on experience aligned with the {job['title']} role "
            "and have detailed my work and projects in my attached resume."
        )

    signoff_contact = f"\n{candidate_email}" if candidate_email else ""
    subject = f"Application for {job['title']} — {candidate_name}"
    body = (
        f"Hi {job['company']} Hiring Team,\n\n"
        f"I am reaching out to apply for the {job['title']} position ({job['location']}).\n\n"
        f"{background_line}\n\n"
        f"Availability: {availability} · Work Authorization: {work_auth}.\n"
        f"I have attached my resume ({resume['filename']}) for your review and would welcome a brief conversation.\n\n"
        f"Best regards,\n"
        f"{candidate_name}{signoff_contact}"
    )

    new_status = "applied" if mark_applied else "ready_for_approval"
    with get_db() as conn:
        conn.execute(
            "UPDATE job_applications SET status = ?, updated_at = ? WHERE id = ?",
            (new_status, now, job_id),
        )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                "AI Job Hunter (Apply-with-Me)",
                "Marked Applied (L3)" if mark_applied else "Drafted Tailored Application Email",
                3 if mark_applied else 1,
                "success",
                f"{job['title']} at {job['company']} using {resume['filename']}",
                now,
            ),
        )

    return {
        "job_id": job_id,
        "company": job["company"],
        "role_title": job["title"],
        "recipient_email": recipient_email.strip(),
        "resume_filename": resume["filename"],
        "subject": subject,
        "body": body,
        "status": new_status,
    }


def generate_referral_draft(
    job_id: int,
    referrer_name: str = "Hiring Team",
    referrer_email: str = "",
    post_context: str = "",
    custom_subject: str = "",
    custom_body: str = "",
) -> Dict[str, Any]:
    """Commercial warm referral ask grounded in the active user's profile & resume."""
    profile = get_job_profile()
    resume = _get_active_resume()
    now = utc_now()

    with get_db() as conn:
        row = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise LookupError("Job not found")
        job = dict(row)

    candidate_name = profile.get("candidate_name") or "Applicant"
    candidate_email = profile.get("candidate_email") or ""
    availability = profile.get("availability") or "Immediate"
    skills = profile.get("skills_summary") or ""
    first_name = (referrer_name.strip().split()[0]) if referrer_name.strip() else "there"

    opener = (
        f"I saw your post about {post_context.strip()} and wanted to reach out directly."
        if post_context.strip()
        else f"I noticed you are on the team at {job['company']} and open to connecting about {job['title']} opportunities."
    )
    skills_line = (
        f" My key skills include {skills}."
        if skills
        else f" I have attached my resume ({resume['filename']}) with my relevant experience and projects."
    )
    signoff_contact = f"\n{candidate_email}" if candidate_email else ""

    subject = custom_subject.strip() or f"Quick referral ask: {job['title']} at {job['company']} — {candidate_name}"
    body = custom_body.strip() or (
        f"Hi {first_name},\n\n"
        f"{opener}{skills_line}\n\n"
        f"I am available ({availability}) and would love to be considered for {job['title']} ({job['location']}). "
        f"If my profile ({resume['filename']}) looks like a fit, would you be open to referring me?\n\n"
        f"Thanks so much,\n"
        f"{candidate_name}{signoff_contact}"
    )

    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO referrals
                (job_id, company, role_title, referrer_name, referrer_email, post_context, subject, body, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'drafted', ?, ?)
            """,
            (
                job_id,
                job["company"],
                job["title"],
                referrer_name.strip() or "Referrer",
                referrer_email.strip(),
                post_context.strip(),
                subject,
                body,
                now,
                now,
            ),
        )
        ref_id = cursor.lastrowid
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                "AI Job Hunter (Warm Referrals)",
                "Drafted Warm Referral Ask",
                1,
                "success",
                f"Referral ask to {referrer_name.strip() or 'Referrer'} for {job['title']} at {job['company']}.",
                now,
            ),
        )
        saved = dict(conn.execute("SELECT * FROM referrals WHERE id = ?", (ref_id,)).fetchone())

    saved["resume_filename"] = resume["filename"]
    return saved


def list_referrals() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM referrals ORDER BY id DESC").fetchall()
        return rows_to_dicts(rows)


def update_referral_status(ref_id: int, status: str) -> Dict[str, Any]:
    allowed = {"drafted", "sent", "replied", "referred"}
    if status not in allowed:
        raise ValueError(f"Invalid referral status '{status}'.")
    now = utc_now()
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM referrals WHERE id = ?", (ref_id,)).fetchone()
        if not existing:
            raise LookupError("Referral not found")
        conn.execute(
            "UPDATE referrals SET status = ?, updated_at = ? WHERE id = ?",
            (status, now, ref_id),
        )
        if status == "sent" and existing["job_id"]:
            conn.execute(
                "UPDATE job_applications SET status = 'referral_sent', updated_at = ? WHERE id = ?",
                (now, existing["job_id"]),
            )
        conn.execute(
            """
            INSERT INTO activity_logs (agent_name, action, permission_level, status, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                "AI Job Hunter (Warm Referrals)",
                f"Referral Status -> {status}",
                3 if status == "sent" else 1,
                "success",
                f"Referral at {existing['company']} ({existing['role_title']}) marked '{status}'.",
                now,
            ),
        )
        return dict(conn.execute("SELECT * FROM referrals WHERE id = ?", (ref_id,)).fetchone())
