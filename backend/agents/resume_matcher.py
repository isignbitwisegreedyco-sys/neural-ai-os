"""Pure resume-evidence matching, scam filtering, public email extraction, and tailored outreach drafting."""
from __future__ import annotations

import re
import urllib.parse
from typing import Any, Dict, List, Sequence, Tuple

KNOWN_SKILLS: tuple[str, ...] = (
    "Python", "FastAPI", "Django", "Flask", "React", "TypeScript", "JavaScript", "Next.js",
    "Node.js", "HTML", "CSS", "Tailwind", "SQL", "PostgreSQL", "Supabase", "MongoDB",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Git", "C++", "Java", "Go",
    "Data Analysis", "Product Analytics", "SQLite", "Excel", "Tableau", "Power BI",
    "Machine Learning", "LLM", "AI", "Consulting", "Operations", "Product Management",
    "Marketing", "Sales", "Finance", "Insurance", "DHA", "DoH", "MOHRE", "Playwright",
)

INDIA_GEO_TOKENS: tuple[str, ...] = (
    "india", "bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "delhi",
    "ncr", "noida", "gurgaon", "gurugram", "chennai", "kolkata", "ahmedabad",
    "jaipur", "kochi", "indore", "chandigarh", "remote india", ".in/",
)

_SCAM_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"\b(registration|security|processing|training)\s+fee\b", "Requests upfront fee"),
    (r"\bpay\s+(?:rs|inr|usd|\$)?\s*\d+\s+(?:before|to\s+apply|for\s+onboarding)\b", "Requests payment to apply"),
    (r"\btelegram\s+only\s+earn\s+daily\b", "Suspicious earnings spam"),
    (r"\bno\s+interview\s+direct\s+joining\s+fee\b", "Suspicious direct-joining fee claim"),
)

_EMAIL_RE = re.compile(r"\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,12})\b")
_IGNORED_EMAIL_DOMAINS = {
    "example.com", "example.org", "example.net", "test.com", "sentry.io", "wixpress.com",
}
_IGNORED_EMAIL_PREFIXES = ("noreply@", "no-reply@", "donotreply@", "mailer-daemon@")
def sanitize_http_url(url: str) -> str:
    """Allow only absolute http/https URLs; reject javascript:, data:, or relative tricks."""
    raw = (url or "").strip()
    if not raw:
        return ""
    try:
        parsed = urllib.parse.urlparse(raw)
    except Exception:
        return ""
    if parsed.scheme.lower() in {"http", "https"} and parsed.netloc:
        return raw
    return ""


_IGNORED_EMAIL_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".css", ".js")


def extract_public_emails(text: str) -> List[str]:
    """Extract unique publicly posted email addresses, filtering obvious non-contact addresses."""
    if not text:
        return []
    found: List[str] = []
    seen = set()
    for match in _EMAIL_RE.finditer(text):
        email = match.group(1).strip().rstrip(".,;:)")
        lower = email.lower()
        domain = lower.split("@", 1)[-1]
        if (
            lower in seen
            or domain in _IGNORED_EMAIL_DOMAINS
            or lower.startswith(_IGNORED_EMAIL_PREFIXES)
            or lower.endswith(_IGNORED_EMAIL_SUFFIXES)
        ):
            continue
        seen.add(lower)
        found.append(email)
    return found


def is_scam_or_spam(title: str, company: str, snippet: str, url: str = "") -> Tuple[bool, str]:
    """Screen out obvious pay-to-apply or spam listings."""
    blob = " ".join([title or "", company or "", snippet or "", url or ""]).lower()
    if not (title or "").strip():
        return True, "Missing job title"
    for pattern, reason in _SCAM_PATTERNS:
        if re.search(pattern, blob):
            return True, reason
    return False, ""


def _extract_college(resume_text: str, college_hint: str = "") -> str:
    if (college_hint or "").strip():
        return college_hint.strip()
    if not resume_text:
        return ""
    for line in resume_text.splitlines():
        clean = " ".join(line.split())
        if len(clean) > 120:
            continue
        if re.search(r"\b(university|institute of technology|iit|nit|iiit|bits|college|school of)\b", clean, re.I):
            cleaned = re.sub(r"^(education|b\.?tech|m\.?tech|mca|bca|b\.?sc|mba|b\.?e\.?)\s*[:,-]?\s*", "", clean, flags=re.I)
            return cleaned.strip(" ,-|")[:100]
    return ""


def parse_resume_evidence(
    resume_text: str,
    skills: Sequence[str] = (),
    college_hint: str = "",
) -> Dict[str, Any]:
    """Extract factual skills, concrete highlights, and education from the user's real resume."""
    ordered_skills: List[str] = []
    seen_lower = set()

    for raw in skills:
        s = str(raw).strip()
        if s and s.lower() not in seen_lower:
            seen_lower.add(s.lower())
            ordered_skills.append(s)

    text = (resume_text or "").strip()
    if text:
        for known in KNOWN_SKILLS:
            if known.lower() in seen_lower:
                continue
            pattern = r"(?<![A-Za-z0-9])" + re.escape(known.lower()) + r"(?![A-Za-z0-9])"
            if re.search(pattern, text.lower()):
                seen_lower.add(known.lower())
                ordered_skills.append(known)

    highlights: List[str] = []
    if text:
        for line in text.splitlines():
            clean = line.strip("•-* \t")
            if len(clean) < 24 or len(clean) > 220:
                continue
            if clean.startswith("[File saved, but automatic text extraction returned:"):
                continue
            if re.search(r"@|linkedin\.com/|\+?\d[\d\s-]{8,}", clean, re.I) or clean.count("|") >= 2:
                continue
            if clean not in highlights:
                highlights.append(clean)
            if len(highlights) >= 3:
                break

    return {
        "skills": ordered_skills,
        "highlights": highlights,
        "college": _extract_college(text, college_hint),
        "has_resume": bool(text),
    }


def _is_india_job(blob: str) -> bool:
    return any(tok in blob for tok in INDIA_GEO_TOKENS)


def score_opportunity(
    job: Dict[str, Any],
    candidate: Dict[str, Any],
    evidence: Dict[str, Any],
    india_priority: bool = True,
) -> Dict[str, Any]:
    """Score fit against resume evidence and apply India-first priority without hiding global roles."""
    title = str(job.get("title") or "").strip()
    company = str(job.get("company") or "").strip()
    location = str(job.get("location") or "Any location").strip()
    snippet = str(job.get("snippet") or "").strip()
    source = str(job.get("source") or "").strip()
    blob = f"{title} {company} {location} {snippet} {job.get('source_url', '')}".lower()

    target_role = str(candidate.get("target_role") or "").lower()
    target_loc = str(candidate.get("target_location") or "any location").lower()
    role_tokens = [
        t for t in re.findall(r"[a-z0-9+#]+", target_role)
        if len(t) > 2 and t not in {"any", "role", "suitable", "jobs"}
    ]

    score = 52
    reasons: List[str] = []

    if not role_tokens:
        score += 14
        reasons.append("Open target role")
    else:
        hits = [t for t in role_tokens if t in blob]
        if hits:
            score += min(24, int(24 * len(hits) / len(role_tokens)))
            reasons.append(f"Role match ({', '.join(hits[:4])})")

    skills = list(evidence.get("skills") or candidate.get("skills") or [])
    matched_skills = [
        s for s in skills
        if re.search(r"(?<![A-Za-z0-9])" + re.escape(s.lower()) + r"(?![A-Za-z0-9])", blob)
    ]
    if matched_skills:
        score += min(16, 4 * len(matched_skills))
        reasons.append(f"Resume skills matched: {', '.join(matched_skills[:4])}")

    is_india = _is_india_job(blob)
    is_remote = "remote" in blob or "anywhere" in blob or "worldwide" in blob
    loc_lower = location.lower()
    wants_india = india_priority or "india" in target_loc

    if wants_india and is_india:
        score += 10
        reasons.append("India priority match")
    elif any(k in target_loc for k in ("any", "worldwide", "global")) or is_remote or target_loc in loc_lower:
        score += 5
        reasons.append("Global / remote match")

    source_lower = source.lower()
    if any(k in source_lower for k in ("employee", "hidden", "social", "post")):
        score += 4
        reasons.append("Direct team/employee post")
    elif any(k in source_lower for k in ("official", "portal", "ats", "greenhouse", "lever", "ashby")):
        score += 4
        reasons.append("Official company portal")

    if job.get("contact_email") or extract_public_emails(snippet):
        score += 3
        reasons.append("Direct contact email listed")

    score = min(99, max(40, score))
    if score >= 82:
        eligibility = "strong_fit"
    elif score >= 65:
        eligibility = "review_required"
    else:
        eligibility = "low_match"

    return {
        **job,
        "match_score": score,
        "eligibility": eligibility,
        "matched_skills": matched_skills,
        "india_match": is_india,
        "reasons": reasons or ["Matched by discovery criteria"],
    }


def build_tailored_application_email(
    job: Dict[str, Any],
    candidate: Dict[str, Any],
    evidence: Dict[str, Any],
) -> Dict[str, Any]:
    """Pre-write an honest application email grounded strictly in the candidate's resume and profile."""
    company = str(job.get("company") or "Hiring Team").strip()
    title = str(job.get("title") or "Open Role").strip()
    location = str(job.get("location") or "Remote / India").strip()
    portal_url = sanitize_http_url(str(job.get("source_url") or job.get("url") or ""))
    name = str(candidate.get("candidate_name") or "Candidate").strip()
    email = str(candidate.get("candidate_email") or "").strip()
    availability = str(candidate.get("availability") or "Immediate").strip()
    work_auth = str(candidate.get("work_authorization") or "Open to India & remote/global roles").strip()

    matched_skills = list(job.get("matched_skills") or [])
    skills_to_cite = matched_skills or list(evidence.get("skills") or [])[:5]
    skills_line = (
        f"My core hands-on skills include {', '.join(skills_to_cite)}."
        if skills_to_cite
        else "My relevant background and project work are detailed in my attached resume."
    )

    highlights = list(evidence.get("highlights") or [])
    highlight_line = f" Notably: {highlights[0]}" if highlights else ""

    emails = extract_public_emails(f"{job.get('contact_email', '')} {job.get('snippet', '')}")
    recipient_email = emails[0] if emails else ""

    portal_line = f"\nRole link: {portal_url}" if portal_url else ""
    contact_line = f"\n{email}" if email else ""

    subject = f"Application: {title} at {company} — {name}"
    body = (
        f"Hi {company} Hiring Team,\n\n"
        f"I am applying for the {title} opening ({location}). "
        f"{skills_line}{highlight_line}\n\n"
        f"Availability: {availability} | Work authorization: {work_auth}."
        f"{portal_line}\n"
        f"I have attached my resume for review and would appreciate the chance to speak.\n\n"
        f"Best regards,\n{name}{contact_line}"
    )

    return {
        "company": company,
        "title": title,
        "location": location,
        "portal_url": portal_url,
        "recipient_email": recipient_email,
        "channel": "email" if recipient_email else "portal_or_email",
        "subject": subject,
        "body": body,
        "matched_skills": skills_to_cite,
        "requires_user_approval": True,
    }


def build_tailored_referral_message(
    job: Dict[str, Any],
    referrer: Dict[str, Any],
    candidate: Dict[str, Any],
    evidence: Dict[str, Any],
) -> Dict[str, Any]:
    """Pre-write a concise referral ask tailored to the role, referrer context, and resume."""
    company = str(job.get("company") or "your company").strip()
    title = str(job.get("title") or "open role").strip()
    portal_url = sanitize_http_url(str(job.get("source_url") or ""))
    ref_name = str(referrer.get("name") or "Team Member").strip()
    first_name = ref_name.split()[0] if ref_name else "there"
    ref_email = str(referrer.get("email") or "").strip()
    reason = str(referrer.get("reason") or "").strip()
    post_url = sanitize_http_url(str(referrer.get("profile_or_post_url") or ""))
    candidate_name = str(candidate.get("candidate_name") or "Candidate").strip()
    candidate_email = str(candidate.get("candidate_email") or "").strip()

    skills = list(job.get("matched_skills") or evidence.get("skills") or [])[:4]
    skills_phrase = f" with {', '.join(skills)}" if skills else ""

    if "referral" in reason.lower():
        opener = f"I saw your post offering referrals at {company} and wanted to reach out regarding the {title} opening."
    elif "alumni" in reason.lower():
        opener = f"Fellow alum here—noticed you are at {company} and wanted to connect about the {title} role."
    else:
        opener = f"I noticed your team at {company} is hiring for {title} and wanted to reach out briefly."

    link_line = f" Posting: {portal_url}" if portal_url else ""
    contact_line = f"\n{candidate_email}" if candidate_email else ""
    subject = f"Referral request: {title} at {company} — {candidate_name}"
    body = (
        f"Hi {first_name},\n\n"
        f"{opener} I have relevant background{skills_phrase} matching the role.{link_line}\n\n"
        f"If my resume looks like a fit, would you be open to referring me or pointing me to the team lead?\n\n"
        f"Thanks,\n{candidate_name}{contact_line}"
    )

    return {
        "company": company,
        "role_title": title,
        "referrer_name": ref_name,
        "referrer_role": str(referrer.get("role") or ""),
        "referrer_email": ref_email,
        "profile_or_post_url": post_url,
        "reason": reason,
        "channel": "email" if ref_email else "linkedin_note",
        "subject": subject,
        "body": body,
        "requires_user_approval": True,
    }


_SECTION_HEADING_RE = re.compile(
    r"\b(resume|curriculum\s+vitae|cv|summary|profile|experience|education|skills|projects|certifications|contact)\b",
    re.IGNORECASE,
)
_PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}")
_URL_RE = re.compile(r"(?:https?://)?(?:www\.)?[A-Za-z0-9.-]+\.[A-Za-z]{2,10}(?:/[^\s|,;)<>\]]*)?")
_DEGREE_RE = re.compile(
    r"\b((?:B\.?\s*Tech|M\.?\s*Tech|B\.E|M\.E|MCA|BCA|MBA|BBA|B\.?\s*Sc|M\.?\s*Sc|Ph\.?\s*D|Bachelor(?:'s)?|Master(?:'s)?)\b\.?(?:\s+(?:in|of))?[^,\n|]{0,45})",
    re.IGNORECASE,
)


def extract_structured_profile_from_resume(resume_text: str) -> Dict[str, Any]:
    """Extract clean contact links, education, experience, skills, and pitch from resume text."""
    text = (resume_text or "").strip()
    evidence = parse_resume_evidence(text)
    emails: List[str] = []
    for m in _EMAIL_RE.finditer(text):
        email = m.group(1).strip().rstrip(".,;:)")
        lower = email.lower()
        domain = lower.split("@", 1)[-1]
        if (
            domain in {"sentry.io", "wixpress.com"}
            or lower.startswith(_IGNORED_EMAIL_PREFIXES)
            or lower.endswith(_IGNORED_EMAIL_SUFFIXES)
        ):
            continue
        emails.append(email)
        break
    email_domains = {e.split("@", 1)[-1].lower() for e in emails}

    candidate_name = ""
    for line in text.splitlines()[:8]:
        clean = " ".join(line.split()).strip(" -|•·,:")
        if not clean or len(clean) > 60 or "@" in clean or "http" in clean.lower():
            continue
        if any(ch.isdigit() for ch in clean) or _SECTION_HEADING_RE.search(clean):
            continue
        words = [w for w in re.split(r"\s+", clean) if re.fullmatch(r"[A-Za-z.'-]+", w)]
        if 2 <= len(words) <= 5 and len(words) == len(clean.split()):
            candidate_name = " ".join(words)
            break

    phone = ""
    for m in _PHONE_RE.finditer(text):
        digits = re.sub(r"\D", "", m.group(0))
        if 10 <= len(digits) <= 14:
            phone = m.group(0).strip()
            break

    linkedin_url = ""
    github_url = ""
    portfolio_url = ""
    email_lowers = {e.lower() for e in emails}
    for m in _URL_RE.finditer(text):
        raw = m.group(0).rstrip(".,;:)")
        if "@" in text[max(0, m.start() - 1) : min(len(text), m.end() + 1)]:
            continue
        lower = raw.lower()
        if any(lower in full_em or lower == d or lower.endswith("." + d) for full_em in email_lowers for d in email_domains):
            continue
        if lower.rstrip(".") in {"b.tech", "m.tech", "b.e", "m.e", "b.sc", "m.sc"}:
            continue
        if any(lower.endswith(ext) for ext in (".js", ".ts", ".py", ".css", ".png", ".jpg", ".pdf")):
            continue
        full_url = sanitize_http_url(raw if lower.startswith(("http://", "https://")) else f"https://{raw}")
        if not full_url:
            continue
        if "linkedin.com/" in lower and not linkedin_url:
            linkedin_url = full_url
        elif "github.com/" in lower and not github_url:
            github_url = full_url
        elif "linkedin.com" not in lower and "github.com" not in lower and not portfolio_url:
            portfolio_url = full_url

    deg_match = _DEGREE_RE.search(text)
    degree = re.sub(r"\s+", " ", deg_match.group(1)).strip(" ,-|")[:80] if deg_match else ""
    edu_line_m = re.search(
        r"(?:education|b\.?tech|m\.?tech|bachelor|master|university|institute|iit|nit|iiit|bits)[^\n]*\b(199\d|20[0-3]\d)\b",
        text,
        re.IGNORECASE,
    )
    year_match = edu_line_m or re.search(r"\b(199\d|20[0-3]\d)\b", text)
    graduation_year = year_match.group(1) if year_match else ""
    exp_match = re.search(r"\b(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\b", text, re.IGNORECASE)
    years_experience = exp_match.group(1) if exp_match else ""

    skills = list(evidence.get("skills") or [])
    highlights = list(evidence.get("highlights") or [])
    pitch_parts = []
    if skills:
        pitch_parts.append(f"Hands-on builder with {', '.join(skills[:6])}.")
    if highlights:
        pitch_parts.append(highlights[0])

    return {
        "candidate_name": candidate_name,
        "candidate_email": emails[0] if emails else "",
        "phone": phone,
        "linkedin_url": linkedin_url,
        "github_url": github_url,
        "portfolio_url": portfolio_url,
        "college": evidence.get("college") or "",
        "degree": degree,
        "graduation_year": graduation_year,
        "years_experience": years_experience,
        "skills": skills,
        "highlights": highlights,
        "cover_pitch": " ".join(pitch_parts).strip(),
    }
