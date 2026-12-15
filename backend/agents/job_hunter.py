"""Agent 1: AI Job Hunter — Hopin-Inspired Hidden Jobs, Apply-with-Me & Warm Referrals."""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from database import get_db, rows_to_dicts, utc_now

USER_JOB_PROFILE: Dict[str, Any] = {
    "target_location": "Dubai, UAE",
    "target_role": "Associate Consultant",
    "related_roles": [
        "Health Insurance Consultant",
        "Insurance Advisor (DHA / DoH / MOHRE)",
        "Business Consultant",
        "React / Frontend Developer",
        "Advisory Associate",
    ],
    "salary": "Negotiable",
    "uae_work_authorization": "Requires sponsorship",
    "availability": "Immediate",
    "current_location": "Noida, UP, India",
    "open_to_relocation": True,
    "supported_portals": [
        "LinkedIn Posts (Hidden Jobs)",
        "X / Twitter Posts (Hidden Jobs)",
        "Indeed UAE",
        "Naukrigulf",
        "Bayt",
        "GulfTalent",
        "Company Career Portals",
    ],
}

HIDDEN_JOB_RADAR_PRESETS: List[Dict[str, str]] = [
    {
        "id": "dubai-assoc-hidden",
        "label": "Hidden Dubai Associate Consultant Posts (LinkedIn)",
        "platform": "LinkedIn Posts",
        "badge": "First 5 Applicants",
        "why": "Surfaces hiring manager posts ('hiring', 'DM me', 'send resume') before roles hit crowded job portals.",
        "query": 'site:linkedin.com/posts ("hiring" OR "DM me" OR "send your resume") ("Associate Consultant" OR "Business Consultant") ("Dubai" OR "UAE")',
    },
    {
        "id": "uae-health-ins-hidden",
        "label": "Hidden UAE Health Insurance / DHA / DoH Roles (LinkedIn)",
        "platform": "LinkedIn Posts",
        "badge": "Direct Resume Match",
        "why": "Targets UAE medical insurance & insurtech teams matching your Policybazaar.ae + DHA/DoH/MOHRE background.",
        "query": 'site:linkedin.com/posts ("hiring" OR "looking for") ("Health Insurance" OR "Medical Insurance" OR "DHA" OR "Policybazaar" OR "InsuranceMarket") "Dubai"',
    },
    {
        "id": "dubai-referrers",
        "label": "Warm Referrers in Dubai (Posted 'Happy to Refer')",
        "platform": "LinkedIn Referrals",
        "badge": "Warm Referral",
        "why": "Finds employees who explicitly offered referrals — never a cold message.",
        "query": 'site:linkedin.com/posts ("happy to refer" OR "can refer" OR "#referral") ("Dubai" OR "UAE") ("Consultant" OR "Insurance" OR "React" OR "Frontend")',
    },
    {
        "id": "dubai-react-hidden",
        "label": "Hidden Dubai React / TypeScript Roles (LinkedIn & X)",
        "platform": "X / LinkedIn",
        "badge": "Tech Track",
        "why": "Finds founders and engineering leads hiring React.js / TypeScript developers in Dubai with relocation.",
        "query": '(site:linkedin.com/posts OR site:x.com) ("hiring" OR "DM me") ("React" OR "TypeScript" OR "Frontend") ("Dubai" OR "UAE")',
    },
]


def _get_active_resume() -> Dict[str, Any]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, filename, extracted_text, char_count FROM documents WHERE is_resume = 1 ORDER BY id DESC LIMIT 1"
        ).fetchone()
        if row:
            return dict(row)
    return {
        "id": None,
        "filename": "Ankush_Kushwaha_Dubai_Resume.pdf",
        "extracted_text": "",
        "char_count": 0,
    }


def score_job_opportunity(
    title: str, location: str, sponsorship_note: str = "", notes: str = "", source: str = ""
) -> Tuple[int, str]:
    """Rule-based fit scoring grounded in Ankush's verified Dubai resume."""
    score = 35
    reasons: List[str] = []

    title_l = title.lower()
    loc_l = location.lower()
    spon_l = sponsorship_note.lower()
    notes_l = notes.lower()
    source_l = source.lower()

    if "associate consultant" in title_l:
        score += 30
        reasons.append("Exact target role match (Associate Consultant)")
    elif any(
        kw in title_l
        for kw in [
            "health insurance",
            "insurance advisor",
            "insurance consultant",
            "insurance sales",
            "policybazaar",
        ]
    ):
        score += 28
        reasons.append("Direct Policybazaar.ae / UAE health insurance advisory match")
    elif any(
        kw in title_l
        for kw in ["react", "typescript", "frontend", "front-end", "web developer"]
    ):
        score += 24
        reasons.append("Strong React.js / TypeScript technical stack match")
    elif any(
        kw in title_l
        for kw in ["consultant", "analyst", "advisory", "associate", "strategy", "operations"]
    ):
        score += 20
        reasons.append("Strong related consulting/analyst role match")
    else:
        reasons.append("Review JD alignment with Dubai resume")

    if "dubai" in loc_l:
        score += 20
        reasons.append("Exact target city (Dubai, UAE)")
    elif "uae" in loc_l or "abu dhabi" in loc_l or "remote" in loc_l:
        score += 12
        reasons.append("UAE / Remote location compatible with relocation")

    if "hidden" in source_l or "post" in source_l or "x /" in source_l or "founders" in source_l:
        score += 8
        reasons.append("Hidden / Early-Bird post (low competition)")

    if "sponsor" in spon_l or "visa" in spon_l or "relocation" in spon_l:
        if "no sponsor" in spon_l or "uae nationals only" in spon_l or "local only" in spon_l:
            score -= 25
            reasons.append("Warning: Sponsorship may not be offered")
        else:
            score += 12
            reasons.append("Visa sponsorship / relocation noted")
    elif "immediate" in notes_l:
        score += 5
        reasons.append("Matches immediate availability")

    score = max(0, min(100, score))
    return score, " | ".join(reasons)


def get_hidden_job_radar() -> Dict[str, Any]:
    resume = _get_active_resume()
    return {
        "active_resume": resume["filename"],
        "presets": HIDDEN_JOB_RADAR_PRESETS,
    }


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
    score, reasons = score_job_opportunity(title, location, sponsorship_note, notes, source)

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
            VALUES (?, ?, ?, ?, ?, ?, ?, 'discovered', ?, ?, ?)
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
    allowed = {
        "discovered",
        "saved",
        "tailored",
        "referral_sent",
        "ready_for_approval",
        "applied",
        "interview",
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
    """Hopin-style 'Apply with Me' tailored Gmail application draft grounded in active resume."""
    resume = _get_active_resume()
    now = utc_now()

    with get_db() as conn:
        row = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise LookupError("Job not found")
        job = dict(row)

    title_l = job["title"].lower()
    is_tech = any(k in title_l for k in ["react", "frontend", "developer", "typescript", "software"])

    if is_tech:
        proof_line = (
            "I am completing my MCA in Computer Software Engineering and have built production-ready "
            "web applications using React.js, TypeScript, and JavaScript (ES6+), including Cloud Sound Studio "
            "(zero-dependency Web Audio API player), Numerica Calc (35+ BigInt-powered converters), and "
            "Medicare Health Insurance UAE (translating DHA, DoH, and MOHRE rules into an interactive eligibility tool)."
        )
    else:
        proof_line = (
            "As an Associate Consultant at Policybazaar.ae (Mar–Oct 2026), I advised UAE residents on "
            "health insurance coverage, translated DHA, DoH, and MOHRE regulatory frameworks into structured "
            "eligibility workflows, and applied that domain logic to build the Medicare Health Insurance UAE web app."
        )

    subject = f"Application for {job['title']} — Ankush Kushwaha (Immediate Availability, Dubai)"
    body = (
        f"Hi {job['company']} Hiring Team,\n\n"
        f"I am reaching out to apply for the {job['title']} role in {job['location']}.\n\n"
        f"{proof_line}\n\n"
        "I am available immediately and ready to relocate to Dubai, UAE (requiring UAE work visa sponsorship). "
        f"I have attached my resume ({resume['filename']}) for your review and would welcome a brief conversation.\n\n"
        "Best regards,\n"
        "Ankush Kushwaha\n"
        "isignbitwisegreedy.co@gmail.com"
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
) -> Dict[str, Any]:
    """Hopin-style warm referral ask grounded in active resume + referrer post context."""
    resume = _get_active_resume()
    now = utc_now()

    with get_db() as conn:
        row = conn.execute("SELECT * FROM job_applications WHERE id = ?", (job_id,)).fetchone()
        if not row:
            raise LookupError("Job not found")
        job = dict(row)

    first_name = (referrer_name.strip().split()[0]) if referrer_name.strip() else "there"
    opener = (
        f"I saw your post about {post_context.strip()} and wanted to reach out directly."
        if post_context.strip()
        else f"I saw you're on the team at {job['company']} and open to connecting about {job['title']} roles."
    )

    subject = f"Quick referral ask: {job['title']} at {job['company']} — Ankush Kushwaha"
    body = (
        f"Hi {first_name},\n\n"
        f"{opener} I recently worked as an Associate Consultant at Policybazaar.ae (Mar–Oct 2026), "
        "advising UAE residents on DHA, DoH, and MOHRE health insurance eligibility and building the "
        "Medicare Health Insurance UAE web app (React.js, TypeScript, JS) alongside my MCA.\n\n"
        f"I'm immediately available to relocate to Dubai (with UAE visa sponsorship). "
        f"If you think my profile ({resume['filename']}) fits {job['title']}, would you be open to referring me?\n\n"
        "Thanks so much,\n"
        "Ankush Kushwaha\n"
        "isignbitwisegreedy.co@gmail.com"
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
