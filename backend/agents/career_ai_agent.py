"""Hybrid Multi-Agent Career AI Engine: Real Tool Execution + Ephemeral Free-Tier LLM (Gemini / Groq)."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import hashlib
import html
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Sequence

from agents.browser_agent import _SAFE_OPENER, _fallback_http_browse, validate_public_http_url, web_search
from agents.discovery_sources import (
    fetch_ashby_jobs,
    fetch_greenhouse_jobs,
    fetch_lever_jobs,
    find_company_referrers,
    run_public_job_hunt,
)
from agents.resume_matcher import (
    KNOWN_SKILLS,
    build_tailored_application_email,
    build_tailored_referral_message,
    extract_structured_profile_from_resume,
    parse_resume_evidence,
    sanitize_http_url,
    score_opportunity,
)

_URL_IN_TEXT_RE = re.compile(r"https?://[^\s<>'\"`)\]]+", re.IGNORECASE)


def inspect_public_url(raw_url: str) -> Dict[str, Any]:
    """Safely fetch and parse a public web/job page without local filesystem or SQLite writes."""
    safe_url = validate_public_http_url(raw_url)
    page = _fallback_http_browse(safe_url)
    parsed = urllib.parse.urlparse(str(page.get("final_url") or safe_url))
    qs = urllib.parse.parse_qs(parsed.query)
    gh_jid = (qs.get("gh_jid") or [""])[0].strip()
    if gh_jid.isdigit():
        host_parts = [p for p in parsed.netloc.lower().split(".") if p and p not in {"www", "jobs", "careers", "boards"}]
        board_slug = host_parts[0] if host_parts else ""
        if board_slug and re.match(r"^[a-z0-9-]+$", board_slug):
            api_url = validate_public_http_url(
                f"https://boards-api.greenhouse.io/v1/boards/{board_slug}/jobs/{gh_jid}"
            )
            try:
                req = urllib.request.Request(api_url, headers={"User-Agent": "NeuralJobs/1.0"})
                with _SAFE_OPENER.open(req, timeout=8) as resp:
                    if resp.status == 200:
                        data = json.loads(resp.read().decode("utf-8", errors="replace"))
                        raw_html = html.unescape(str(data.get("content") or ""))
                        clean = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", raw_html)).strip()
                        if clean:
                            page["cleanText"] = clean[:10000]
                        if data.get("title"):
                            page["page_title"] = str(data["title"])
            except Exception:
                pass
    return page


def _call_gemini_chat(
    system_prompt: str,
    messages: List[Dict[str, str]],
    api_key: str = "",
    model: str = "gemini-2.5-flash",
) -> Optional[Dict[str, Any]]:
    key = (api_key or os.getenv("GEMINI_API_KEY", "")).strip()
    if not key:
        return None
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
    contents = []
    for msg in messages[-10:]:
        role = "model" if msg.get("role") == "assistant" else "user"
        text = str(msg.get("content") or "").strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text[:12000]}]})
    if not contents:
        return None

    payload = {
        "system_instruction": {"parts": [{"text": system_prompt[:12000]}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 1400},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=28) as resp:
            if resp.status != 200:
                return None
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        candidates = data.get("candidates") or []
        if not candidates:
            return None
        parts = (candidates[0].get("content") or {}).get("parts") or []
        reply = "".join(p.get("text", "") for p in parts).strip()
        return {"model": model, "reply": reply} if reply else None
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError):
        return None


def _call_groq_chat(
    system_prompt: str,
    messages: List[Dict[str, str]],
    api_key: str = "",
    model: str = "llama-3.3-70b-versatile",
) -> Optional[Dict[str, Any]]:
    key = (api_key or os.getenv("GROQ_API_KEY", "")).strip()
    if not key:
        return None
    url = "https://api.groq.com/openai/v1/chat/completions"
    chat_msgs = [{"role": "system", "content": system_prompt[:12000]}]
    for msg in messages[-10:]:
        role = "assistant" if msg.get("role") == "assistant" else "user"
        text = str(msg.get("content") or "").strip()
        if text:
            chat_msgs.append({"role": role, "content": text[:12000]})
    payload = {
        "model": model,
        "messages": chat_msgs,
        "temperature": 0.35,
        "max_tokens": 1400,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}",
            "User-Agent": "NeuralJobs/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=28) as resp:
            if resp.status != 200:
                return None
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        choices = data.get("choices") or []
        if not choices:
            return None
        reply = str((choices[0].get("message") or {}).get("content") or "").strip()
        return {"model": model, "reply": reply} if reply else None
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError):
        return None


def _extract_jd_skills(jd_text: str) -> List[str]:
    blob = (jd_text or "").strip()
    found: List[str] = []
    extra_keywords = (
        "Redis", "Kafka", "GraphQL", "gRPC", "REST", "Microservices", "System Design",
        "CI/CD", "Terraform", "PyTorch", "TensorFlow", "RAG", "LangChain", "Next.js",
    )
    seen = set()
    for skill in tuple(KNOWN_SKILLS) + extra_keywords:
        low = skill.lower()
        if low in seen:
            continue
        if re.search(r"(?<![A-Za-z0-9])" + re.escape(low) + r"(?![A-Za-z0-9])", blob.lower()):
            seen.add(low)
            found.append(skill)
    return found


def analyze_job_vs_resume(
    title: str,
    company: str,
    location: str,
    jd_text: str,
    source_url: str,
    profile: Dict[str, Any],
) -> Dict[str, Any]:
    """Compare candidate's real resume evidence against a job description honestly."""
    raw_skills = profile.get("skills")
    if not raw_skills and profile.get("skills_summary"):
        raw_skills = [s.strip() for s in str(profile.get("skills_summary") or "").split(",") if s.strip()]
    skills_list = list(raw_skills or [])
    resume_text = str(profile.get("resume_text") or "")
    college = str(profile.get("college") or "")

    evidence = parse_resume_evidence(resume_text, skills=skills_list, college_hint=college)
    candidate_skills = list(evidence.get("skills") or skills_list)
    cand_lower = {s.lower() for s in candidate_skills}

    jd_skills = _extract_jd_skills(f"{title} {jd_text}")
    matched_skills = [s for s in jd_skills if s.lower() in cand_lower]
    missing_skills = [s for s in jd_skills if s.lower() not in cand_lower]

    candidate = {
        "candidate_name": profile.get("candidate_name") or "Candidate",
        "candidate_email": profile.get("candidate_email") or "",
        "target_role": profile.get("target_role") or title,
        "target_location": profile.get("target_location") or location,
        "india_priority": profile.get("india_priority", True),
        "work_authorization": profile.get("work_authorization") or "Open to India, remote, or visa-sponsored roles",
        "availability": profile.get("availability") or "Immediate",
        "skills": candidate_skills,
    }
    scored = score_opportunity(
        {
            "title": title,
            "company": company,
            "location": location,
            "source": "Direct URL / JD Analysis" if source_url else "Job Tailoring",
            "source_url": source_url,
            "snippet": jd_text[:600],
        },
        candidate,
        evidence,
    )
    app_email = build_tailored_application_email(scored, candidate, evidence)
    ref_lead = {
        "company": company,
        "name": f"{company} Hiring Team / Insider",
        "role": f"Engineer / Lead at {company}",
        "email": "",
        "reason": "Role-specific referral outreach",
        "profile_or_post_url": "",
    }
    ref_draft = build_tailored_referral_message(scored, ref_lead, candidate, evidence)

    highlights = list(evidence.get("highlights") or [])
    tailored_bullets: List[str] = []
    overlap_phrase = ", ".join(matched_skills[:4]) if matched_skills else ", ".join(candidate_skills[:4]) or "relevant core stack"
    if highlights:
        tailored_bullets.append(
            f"[Impact Alignment] {highlights[0]} — directly applicable to {title} at {company} ({overlap_phrase})."
        )
    tailored_bullets.append(
        f"[Stack Ownership] Built and shipped production workflows using {overlap_phrase} tailored for {company}'s {title} scope."
    )
    if len(highlights) > 1:
        tailored_bullets.append(f"[Proof Point] {highlights[1]}")
    elif missing_skills:
        tailored_bullets.append(
            f"[Bridge Gap Honestly] Prepare concrete examples or a fast prototype covering {', '.join(missing_skills[:3])} before interviewing."
        )

    interview_questions = [
        f"Technical Deep-Dive: Walk through your architecture for a {overlap_phrase} system and how you would scale it at {company}.",
        f"Role Readiness ({title}): " + (
            f"How have you worked alongside or ramped up quickly on {', '.join(missing_skills[:2])}?"
            if missing_skills
            else f"Which production bottleneck did you debug end-to-end recently?"
        ),
        f"Behavioral (STAR): Describe a high-stakes ambiguity you owned from proposal to measurable launch result.",
    ]

    return {
        "title": title,
        "company": company,
        "location": location,
        "source_url": source_url,
        "match_score": scored["match_score"],
        "matched_skills": matched_skills or scored.get("matched_skills") or [],
        "missing_skills": missing_skills,
        "reasons": scored.get("reasons") or [],
        "tailored_bullets": tailored_bullets,
        "cover_letter": app_email["body"],
        "application_email": app_email,
        "referral_note": ref_draft["body"],
        "interview_questions": interview_questions,
        "evidence": evidence,
    }


def _extract_company_hint(text: str) -> str:
    m = re.search(
        r"(?:\bat\b|\bfor\b|\bin\b|@)\s+([A-Z][A-Za-z0-9&._-]{1,30})",
        text or "",
    )
    if m:
        candidate = m.group(1).strip(".,!?")
        if candidate.lower() not in {"india", "remote", "bengaluru", "bangalore", "hybrid", "startup"}:
            return candidate
    known = ("Razorpay", "Stripe", "Figma", "Groww", "CRED", "Meesho", "Swiggy", "PhonePe", "Vercel", "Databricks", "Anthropic", "Notion", "Linear")
    low = (text or "").lower()
    for name in known:
        if name.lower() in low:
            return name
    return ""


def build_portal_bot_kit(
    portal_mode: str,
    profile: Optional[Dict[str, Any]] = None,
    company_hint: str = "",
    jobs: Sequence[Dict[str, Any]] = (),
) -> Optional[Dict[str, Any]]:
    """Build grounded outreach, search deep-links, and autofill Q&A packs for Workday, Naukri, LinkedIn, or Hopin."""
    mode = (portal_mode or "").strip().lower()
    if mode not in {"workday", "naukri", "linkedin", "hopin"}:
        return None
    prof = dict(profile or {})
    raw_skills = prof.get("skills") or [
        s.strip() for s in str(prof.get("skills_summary") or "").split(",") if s.strip()
    ]
    evidence = parse_resume_evidence(
        str(prof.get("resume_text") or ""),
        skills=list(raw_skills),
        college_hint=str(prof.get("college") or ""),
    )
    skills = list(evidence.get("skills") or raw_skills)
    highlights = list(evidence.get("highlights") or [])
    name = str(prof.get("candidate_name") or "Candidate").strip() or "Candidate"
    role = str(prof.get("target_role") or "Software Engineer").strip() or "Software Engineer"
    loc = str(prof.get("target_location") or "India & Remote").strip() or "India & Remote"
    college = str(evidence.get("college") or prof.get("college") or "").strip()
    availability = str(prof.get("availability") or "Immediate").strip() or "Immediate"
    work_auth = str(prof.get("work_authorization") or "Open to India, remote, or visa-sponsored roles").strip()
    comp = company_hint or (str(jobs[0].get("company") or "") if jobs else "") or "Target Company"
    top_skills = ", ".join(skills[:5]) or role

    def _g(q: str) -> str:
        return "https://www.google.com/search?q=" + urllib.parse.quote(q)

    if mode == "workday":
        why_line = (
            f"I bring hands-on experience across {top_skills}"
            + (f" — notably {highlights[0][:140]}" if highlights else "")
            + f" and can contribute immediately ({availability}) on {comp}'s {role} team."
        )
        screening_qa = [
            {"q": "Work Authorization & Availability", "a": f"{work_auth} · Availability: {availability} · Preferred location: {loc}"},
            {"q": f"Why {comp} / Role Fit ({role})?", "a": why_line},
            {"q": "Core Technical Skills Summary", "a": f"{', '.join(skills[:10]) or 'Upload resume to populate exact skills'}{f' · Education: {college}' if college else ''}"},
        ]
        return {
            "portal": "workday",
            "title": "Workday ATS Auto-Fill Bot",
            "company": comp,
            "screening_qa": screening_qa,
            "search_links": [
                {"label": f"Workday Portals ({comp if company_hint else role})", "url": _g(f'site:myworkdayjobs.com "{comp if company_hint else role}" "{loc}"')},
                {"label": "India Workday Engineering Jobs", "url": _g(f'site:myworkdayjobs.com "{role}" (Bengaluru OR Hyderabad OR Pune OR India)')},
            ],
            "summary": (
                f"Workday ATS Kit ({comp} · {role}):\n"
                + "\n".join(f"• {item['q']}: {item['a']}" for item in screening_qa)
                + "\n• Tip: Open your Workday portal tab and click the 1-Click Workday Bookmarklet (supports data-automation-id fields)."
            ),
        }

    if mode == "naukri":
        headline = f"{role} | {', '.join(skills[:6]) or 'Open to Opportunities'} | {availability}{f' | {college}' if college else ''}"[:250]
        key_skills = ", ".join(skills[:14]) or "Add skills or upload resume to populate Naukri Key Skills"
        loc_lower = loc.lower()
        india_cities = ("bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "delhi", "gurugram", "gurgaon", "noida", "chennai", "kolkata", "india")
        matched_city = next((c for c in india_cities if c in loc_lower), "")
        city = matched_city.title() if matched_city else ("India" if ("&" in loc or "/" in loc or not loc.strip()) else loc.split(",")[0].strip())
        role_slug = re.sub(r"[^a-z0-9]+", "-", role.lower()).strip("-") or "software-engineer"
        city_slug = matched_city or (re.sub(r"[^a-z0-9]+", "-", city.lower()).strip("-") or "india")
        recruiter_dm = (
            f"Hi {comp} Hiring Team — reaching out regarding your {role} opening ({city}). "
            f"My core stack includes {top_skills}"
            + (f" and {highlights[0][:120]}" if highlights else "")
            + f". Availability: {availability}. Happy to share my resume right away.\n— {name}"
        )
        search_links = [
            {"label": f"Naukri {role} ({city})", "url": f"https://www.naukri.com/{role_slug}-jobs-in-{city_slug}"},
            {"label": "Naukri India Hubs X-Ray", "url": _g(f'site:naukri.com "{role}" (Bengaluru OR Hyderabad OR Pune OR Gurugram OR Remote)')},
            {"label": f"Naukri {comp} Openings", "url": _g(f'site:naukri.com "{comp}" "{role}"')},
        ]
        return {
            "portal": "naukri",
            "title": "Naukri India Profile & Recruiter Bot",
            "company": comp,
            "headline": headline,
            "key_skills": key_skills,
            "recruiter_dm": recruiter_dm,
            "search_links": search_links,
            "summary": (
                f"Naukri India Pack ({role} · {city}):\n"
                f"• ATS Headline ({len(headline)}/250c): {headline}\n"
                f"• Key Skills: {key_skills}\n\nRecruiter Message:\n{recruiter_dm}"
            ),
        }

    if mode == "linkedin":
        hook = f" ({highlights[0][:65]})" if highlights else ""
        raw_note = (
            f"Hi! Connecting regarding {role} at {comp}. "
            f"I work with {top_skills}{hook} and would appreciate a quick referral or advice if my profile aligns. Thanks, {name}!"
        )
        connection_note = raw_note if len(raw_note) <= 300 else raw_note[:297].rstrip() + "..."
        ref_draft = build_tailored_referral_message(
            {"title": role, "company": comp, "matched_skills": skills[:4]},
            {"company": comp, "name": f"{comp} Team / Alumni"},
            prof,
            evidence,
        )
        people_kw = " ".join(p for p in (comp, role, college) if p).strip()
        jobs_kw = f"{role} {comp}".strip() if company_hint else role
        search_links = [
            {"label": f"LinkedIn {comp} Alumni & Engineers", "url": f"https://www.linkedin.com/search/results/people/?keywords={urllib.parse.quote(people_kw)}"},
            {"label": "LinkedIn Hiring & Referral Posts", "url": _g(f'site:linkedin.com/posts ("we are hiring" OR "happy to refer") "{role}" "{loc}"')},
            {"label": f"LinkedIn {comp if company_hint else role} Jobs", "url": f"https://www.linkedin.com/jobs/search/?keywords={urllib.parse.quote(jobs_kw)}&location={urllib.parse.quote(loc)}"},
        ]
        return {
            "portal": "linkedin",
            "title": "LinkedIn Referral & Networking Bot",
            "company": comp,
            "connection_note": connection_note,
            "referral_dm": ref_draft["body"],
            "search_links": search_links,
            "summary": (
                f"LinkedIn Networking Kit ({comp} · {role}):\n"
                f"• Connection Note ({len(connection_note)}/300c):\n{connection_note}\n\n"
                f"Follow-Up Referral DM:\n{ref_draft['body']}"
            ),
        }

    # Hopin Express mode
    cand_ctx = {
        "candidate_name": name,
        "candidate_email": str(prof.get("candidate_email") or ""),
        "target_role": role,
        "target_location": loc,
        "india_priority": prof.get("india_priority", True),
        "work_authorization": work_auth,
        "availability": availability,
        "skills": skills,
    }
    app_email = build_tailored_application_email(
        {"title": role, "company": comp, "location": loc, "matched_skills": skills[:5]},
        cand_ctx,
        evidence,
    )
    ref_draft = build_tailored_referral_message(
        {"title": role, "company": comp, "matched_skills": skills[:4]},
        {"company": comp, "name": f"{comp} Insider"},
        cand_ctx,
        evidence,
    )
    return {
        "portal": "hopin",
        "title": "Hopin Express Apply & Referral Bot",
        "company": comp,
        "apply_subject": app_email["subject"],
        "apply_body": app_email["body"],
        "referral_dm": ref_draft["body"],
        "search_links": [
            {"label": f"Direct ATS X-Ray ({comp if company_hint else role})", "url": _g(f'(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) "{comp if company_hint else role}" "{loc}"')},
            {"label": "India Startups & Enterprise ATS", "url": _g(f'(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) (Razorpay OR Groww OR CRED OR Meesho OR MongoDB OR Rubrik) "{role}"')},
        ],
        "summary": (
            f"Hopin Express Apply Pack ({comp} · {role}):\n"
            f"• Apply Email Subject: {app_email['subject']}\n\n{app_email['body']}\n\n"
            f"• Paired Insider Note:\n{ref_draft['body']}"
        ),
    }


def _resolve_ats_from_url(career_url: str) -> tuple[str, str]:
    clean = sanitize_http_url(career_url)
    if not clean:
        return "", ""
    m = re.search(
        r"https?://(?:boards\.greenhouse\.io|job-boards\.greenhouse\.io)/([A-Za-z0-9_-]+)",
        clean,
        re.IGNORECASE,
    )
    if m:
        return "greenhouse", m.group(1)
    m = re.search(r"https?://jobs\.lever\.co/([A-Za-z0-9_-]+)", clean, re.IGNORECASE)
    if m:
        return "lever", m.group(1)
    m = re.search(r"https?://jobs\.ashbyhq\.com/([A-Za-z0-9_-]+)", clean, re.IGNORECASE)
    if m:
        return "ashby", m.group(1)
    return "", ""


def connect_organization_autopilot(
    organization: str,
    career_url: str = "",
    target_role: str = "",
    target_location: str = "",
    profile: Optional[Dict[str, Any]] = None,
    max_results: int = 6,
) -> Dict[str, Any]:
    """Connect an organization/company once, auto-discover ATS/portals, and prepare 1-click outreach."""
    prof = dict(profile or {})
    org = (organization or "").strip()
    if not org and career_url:
        host = urllib.parse.urlparse(sanitize_http_url(career_url)).netloc
        org = (host.split(".")[0] if host else "").replace("-", " ").title()
    org = org or "Target Organization"

    role = (target_role or prof.get("target_role") or "Software Engineer").strip() or "Software Engineer"
    loc = (target_location or prof.get("target_location") or "India & Remote").strip() or "India & Remote"
    raw_skills = prof.get("skills") or [
        s.strip() for s in str(prof.get("skills_summary") or "").split(",") if s.strip()
    ]
    evidence = parse_resume_evidence(
        str(prof.get("resume_text") or ""),
        skills=list(raw_skills),
        college_hint=str(prof.get("college") or ""),
    )
    skills = list(evidence.get("skills") or raw_skills)
    cand_ctx = {
        "candidate_name": str(prof.get("candidate_name") or "Candidate").strip() or "Candidate",
        "candidate_email": str(prof.get("candidate_email") or "").strip(),
        "target_role": role,
        "target_location": loc,
        "india_priority": bool(prof.get("india_priority", True)),
        "work_authorization": str(prof.get("work_authorization") or "Open to India, remote, or visa-sponsored roles"),
        "availability": str(prof.get("availability") or "Immediate"),
        "skills": skills,
    }

    resolved_provider, resolved_slug = _resolve_ats_from_url(career_url)
    compact = re.sub(r"[^a-z0-9]", "", org.lower())
    hyphen = re.sub(r"[^a-z0-9]+", "-", org.lower()).strip("-")
    known_aliases = {
        "razorpay": ("greenhouse", "razorpaysoftwareprivatelimited"),
        "groww": ("greenhouse", "groww"),
        "meesho": ("lever", "meesho"),
        "cred": ("lever", "cred"),
        "mongodb": ("greenhouse", "mongodb"),
        "rubrik": ("greenhouse", "rubrik"),
        "elastic": ("greenhouse", "elastic"),
        "notion": ("ashby", "notion"),
        "linear": ("ashby", "linear"),
        "openai": ("ashby", "openai"),
        "perplexity": ("ashby", "perplexity"),
        "supabase": ("ashby", "supabase"),
        "ramp": ("ashby", "ramp"),
    }
    if not resolved_provider and compact in known_aliases:
        resolved_provider, resolved_slug = known_aliases[compact]

    slug_candidates = [s for s in dict.fromkeys([resolved_slug, compact, hyphen]) if s]
    discovered_raw: List[Dict[str, Any]] = []

    if resolved_provider and resolved_slug:
        if resolved_provider == "greenhouse":
            discovered_raw = fetch_greenhouse_jobs(resolved_slug, role, limit=max_results, company_name=org)
        elif resolved_provider == "lever":
            discovered_raw = fetch_lever_jobs(resolved_slug, role, limit=max_results, company_name=org)
        elif resolved_provider == "ashby":
            discovered_raw = fetch_ashby_jobs(resolved_slug, role, limit=max_results, company_name=org)

    if not discovered_raw and slug_candidates:
        probes = []
        for s in slug_candidates[:2]:
            probes.append(("greenhouse", s, fetch_greenhouse_jobs))
            probes.append(("lever", s, fetch_lever_jobs))
            probes.append(("ashby", s, fetch_ashby_jobs))
        with ThreadPoolExecutor(max_workers=6) as pool:
            futures = [(prov, sl, pool.submit(fn, sl, role, max_results, org)) for prov, sl, fn in probes]
            for prov, sl, fut in futures:
                try:
                    rows = fut.result(timeout=5)
                except Exception:
                    rows = []
                if rows:
                    discovered_raw = rows
                    resolved_provider = prov
                    resolved_slug = sl
                    break

    page_preview = None
    clean_career_url = sanitize_http_url(career_url)
    if clean_career_url and not discovered_raw:
        try:
            page_preview = inspect_public_url(clean_career_url)
        except Exception:
            page_preview = None

    try:
        leads = find_company_referrers(org, target_role=role, college=str(evidence.get("college") or prof.get("college") or ""), max_results=3)
    except Exception:
        leads = []
    if not leads:
        leads = [{
            "company": org,
            "name": f"{org} Insider / Team Lead",
            "role": f"Employee at {org}",
            "email": "",
            "profile_or_post_url": "https://www.linkedin.com/search/results/people/?keywords=" + urllib.parse.quote(f"{org} {role}"),
            "reason": "Direct company referral outreach",
        }]

    prepared_jobs: List[Dict[str, Any]] = []
    for raw in discovered_raw[:max_results]:
        scored = score_opportunity(raw, cand_ctx, evidence)
        app_email = build_tailored_application_email(scored, cand_ctx, evidence)
        ref_drafts = [build_tailored_referral_message(scored, ld, cand_ctx, evidence) for ld in leads]
        seed_id = hashlib.sha1(f"{raw.get('source_url','')}|{org}|{raw['title']}".encode("utf-8")).hexdigest()[:12]
        prepared_jobs.append({
            "id": f"org-{seed_id}",
            "title": scored["title"],
            "company": org,
            "location": scored.get("location") or loc,
            "source": raw.get("source") or f"{org} Career Portal",
            "source_url": raw.get("source_url") or clean_career_url,
            "contact_email": raw.get("contact_email") or "",
            "status": "ready_to_send",
            "match_score": scored["match_score"],
            "eligibility": scored["eligibility"],
            "matched_skills": scored["matched_skills"],
            "freshness_label": raw.get("freshness_label") or "Connected Portal",
            "posted_ts": raw.get("posted_ts") or 0,
            "notes": " · ".join(scored.get("reasons") or []) + (f" | {str(raw.get('snippet') or '')[:220]}" if raw.get("snippet") else ""),
            "details": {
                "source": raw.get("source") or f"{org} Career Portal",
                "matched_skills": scored["matched_skills"],
                "freshness_label": raw.get("freshness_label") or "Connected Portal",
                "posted_ts": raw.get("posted_ts") or 0,
                "jd_snippet": str(raw.get("snippet") or "")[:6000],
                "application_email": app_email,
                "referral_leads": leads,
                "referral_draft": ref_drafts[0] if ref_drafts else None,
                "referral_drafts": ref_drafts,
            },
        })

    if not clean_career_url:
        if resolved_provider == "greenhouse" and resolved_slug:
            clean_career_url = f"https://boards.greenhouse.io/{resolved_slug}"
        elif resolved_provider == "lever" and resolved_slug:
            clean_career_url = f"https://jobs.lever.co/{resolved_slug}"
        elif resolved_provider == "ashby" and resolved_slug:
            clean_career_url = f"https://jobs.ashbyhq.com/{resolved_slug}"

    portal_kits = {
        pm: build_portal_bot_kit(pm, prof, company_hint=org, jobs=prepared_jobs)
        for pm in ("hopin", "workday", "naukri", "linkedin")
    }
    def _g(q: str) -> str:
        return "https://www.google.com/search?q=" + urllib.parse.quote(q)

    portal_links = {
        "career_portal": clean_career_url or _g(f'"{org}" careers jobs "{role}"'),
        "ats_xray": _g(f'(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) "{org}" "{role}"'),
        "workday": _g(f'site:myworkdayjobs.com "{org}" "{role}"'),
        "naukri": _g(f'site:naukri.com "{org}" "{role}"'),
        "linkedin_people": f"https://www.linkedin.com/search/results/people/?keywords={urllib.parse.quote((org + ' ' + role + (' ' + str(evidence.get('college') or '') if evidence.get('college') else '')).strip())}",
        "linkedin_jobs": f"https://www.linkedin.com/jobs/search/?keywords={urllib.parse.quote(f'{org} {role}')}&location={urllib.parse.quote(loc)}",
    }

    return {
        "organization": org,
        "resolved_provider": resolved_provider or ("custom_url" if clean_career_url else "portal_search"),
        "resolved_slug": resolved_slug or hyphen,
        "career_portal_url": portal_links["career_portal"],
        "live_jobs_count": len(prepared_jobs),
        "jobs": prepared_jobs,
        "referrer_leads": leads,
        "portal_links": portal_links,
        "portal_kits": portal_kits,
        "page_preview": {
            "page_title": page_preview.get("page_title", ""),
            "cleanText": str(page_preview.get("cleanText") or "")[:600],
            "fields_count": len(page_preview.get("fields") or []),
        } if page_preview else None,
        "summary": (
            f"Connected {org} ({resolved_provider or 'Portal Search'}): discovered {len(prepared_jobs)} live matching role(s), "
            f"{len(leads)} referral lead(s), and generated 1-click Hopin/Workday/Naukri/LinkedIn packs."
        ),
    }


_ACTION_VERB_RE = re.compile(
    r"\b(built|led|designed|shipped|reduced|increased|owned|scaled|automated|launched|improved|architected|engineered|developed|created|optimized|delivered|managed|deployed)\b",
    re.IGNORECASE,
)
_METRIC_RE = re.compile(
    r"(?:\d+(?:\.\d+)?%|\$\d+[A-Za-z0-9,.]*|\d+x\b|\b\d+(?:\.\d+)?\s*(?:k|m|b|lpa|cr|ms|sec|s|min|hrs?|hours?|days?|users?|customers?|requests?|req/s|services|apis)\b)",
    re.IGNORECASE,
)


def score_resume_ats(
    resume_text: str = "",
    target_role: str = "Software Engineer",
    job_description: str = "",
    job_url: str = "",
    profile: Optional[Dict[str, Any]] = None,
    gemini_api_key: str = "",
    groq_api_key: str = "",
) -> Dict[str, Any]:
    """Perform a transparent multi-factor 100-point ATS audit grounded strictly in the real resume."""
    prof = dict(profile or {})
    text = (resume_text or prof.get("resume_text") or "").strip()
    lower = text.lower()
    jd = (job_description or "").strip()
    if (job_url or "").strip() and len(jd) < 500:
        try:
            page = inspect_public_url(job_url.strip())
            fetched = str(page.get("cleanText") or "").strip()
            if fetched:
                jd = f"{jd}\n{fetched}".strip()
        except Exception:
            pass

    raw_prof_skills = prof.get("skills") or [
        s.strip() for s in str(prof.get("skills_summary") or "").split(",") if s.strip()
    ]
    evidence = parse_resume_evidence(text, skills=list(raw_prof_skills), college_hint=str(prof.get("college") or ""))
    cand_skills = list(evidence.get("skills") or [])
    cand_lower = {s.lower() for s in cand_skills}

    # 1. Contact & Links (0-15)
    has_email = bool(
        re.search(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,12}\b", text)
        or (prof.get("candidate_email") or "").strip()
    )
    has_phone = bool(re.search(r"(?:\+?\d[\d\s().-]{8,16}\d)", text) or (prof.get("phone") or "").strip())
    has_linkedin = "linkedin.com" in lower or bool((prof.get("linkedin_url") or "").strip())
    has_portfolio = ("github.com" in lower or "http" in lower or bool((prof.get("github_url") or prof.get("portfolio_url") or "").strip()))
    contact_score = (6 if has_email else 0) + (3 if has_phone else 0) + (3 if has_linkedin else 0) + (3 if has_portfolio else 0)

    # 2. Structure & Standard ATS Sections (0-15)
    has_summary = bool(re.search(r"\b(summary|profile|objective|about)\b", lower))
    has_exp = bool(re.search(r"\b(experience|employment|work history|career|internship)\b", lower))
    has_skills_sec = bool(re.search(r"\b(skills|technologies|tech stack|competencies|tools)\b", lower))
    has_edu = bool(re.search(r"\b(education|university|institute|b\.?tech|m\.?tech|bachelor|master|college)\b", lower))
    has_proj = bool(re.search(r"\b(projects?|achievements?|certifications?|publications?)\b", lower))
    struct_score = min(
        15,
        (3 if has_summary else 0)
        + (4 if has_exp else 0)
        + (4 if has_skills_sec else 0)
        + (2 if has_edu else 0)
        + (2 if has_proj else 0),
    )

    # 3. Impact Verbs & Quantified Metrics (0-25)
    verbs_found = sorted({m.lower() for m in _ACTION_VERB_RE.findall(text)})
    metrics_found = [m.strip() for m in _METRIC_RE.findall(text)]
    verb_pts = min(12, len(verbs_found) * 2)
    metric_pts = min(13, len(metrics_found) * 4 + (1 if len(metrics_found) >= 1 else 0)) if metrics_found else 0
    impact_score = min(25, verb_pts + metric_pts)

    # 4. Role & JD Keyword Alignment (0-35)
    role = (target_role or prof.get("target_role") or "Software Engineer").strip()
    jd_skills = _extract_jd_skills(f"{role} {jd}") if jd else []
    if jd_skills:
        matched_keywords = [s for s in jd_skills if s.lower() in cand_lower or re.search(r"(?<![A-Za-z0-9])" + re.escape(s.lower()) + r"(?![A-Za-z0-9])", lower)]
        missing_keywords = [s for s in jd_skills if s not in matched_keywords]
        jd_match_pct = round(100 * len(matched_keywords) / max(1, len(jd_skills)))
        kw_score = min(35, round(35 * len(matched_keywords) / max(1, len(jd_skills))))
    else:
        matched_keywords = cand_skills[:12]
        role_bench = _extract_jd_skills(role) or ["Python", "SQL", "Git", "System Design", "Docker", "REST"]
        missing_keywords = [s for s in role_bench if s.lower() not in cand_lower]
        jd_match_pct = min(100, round(100 * min(len(matched_keywords), 8) / 8)) if matched_keywords else 0
        role_hits = sum(1 for tok in re.findall(r"[a-z0-9]{3,}", role.lower()) if tok in lower)
        kw_score = min(35, len(matched_keywords) * 4 + min(7, role_hits * 3))

    # 5. Formatting Cleanliness & Length (0-10)
    words = len(re.findall(r"\S+", text))
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    has_error_marker = "automatic text extraction returned" in lower
    if words < 40:
        fmt_score = 2
    else:
        len_pts = 5 if 120 <= words <= 1100 else 3 if 50 <= words <= 1500 else 2
        line_pts = 3 if len(lines) >= 8 else 1
        clean_pts = 2 if not has_error_marker else 0
        fmt_score = min(10, len_pts + line_pts + clean_pts)

    overall_score = max(0, min(100, contact_score + struct_score + impact_score + kw_score + fmt_score))
    grade = "A+" if overall_score >= 90 else "A" if overall_score >= 80 else "B" if overall_score >= 68 else "C" if overall_score >= 52 else "Needs Work"
    verdict = (
        "Interview-Ready ATS Standout"
        if overall_score >= 82
        else "Solid Fit — Add Targeted Gaps"
        if overall_score >= 65
        else "Needs Structure, Metrics & Keywords"
    )

    strengths: List[str] = []
    improvements: List[str] = []
    if contact_score >= 12:
        strengths.append("Contact block & professional links (email/LinkedIn/GitHub) are ATS-complete.")
    else:
        improvements.append("Include email, phone number, LinkedIn URL, and GitHub/portfolio link in a clean single-line header.")

    if struct_score >= 12:
        strengths.append("Clear standard headings detected (Experience, Skills, Education, Projects).")
    else:
        missing_secs = [nm for flag, nm in ((has_summary, "Summary"), (has_exp, "Experience"), (has_skills_sec, "Skills"), (has_edu, "Education"), (has_proj, "Projects")) if not flag]
        improvements.append(f"Add standard ATS section headings: {', '.join(missing_secs)}.")

    if len(metrics_found) >= 2:
        strengths.append(f"Includes {len(metrics_found)} measurable metric(s) and {len(verbs_found)} action verb(s).")
    else:
        improvements.append("Add quantified numbers to bullet points (e.g., latency % reduced, users served, requests/day, hours saved).")

    if missing_keywords:
        improvements.append(f"If you have hands-on experience with them, weave in JD/role keywords: {', '.join(missing_keywords[:6])}.")
    elif matched_keywords:
        strengths.append(f"Strong keyword overlap across {', '.join(matched_keywords[:6])}.")

    if words < 120:
        improvements.append(f"Resume is brief ({words} words); expand bullet achievements to 250–650 words in the Builder below.")

    highlights = list(evidence.get("highlights") or [])
    summary_suggestion = (
        f"{role} skilled in {', '.join(cand_skills[:6]) or 'modern software delivery'}"
        + (f" ({evidence.get('college')})" if evidence.get("college") else "")
        + (f". Track record includes: {highlights[0][:140]}." if highlights else ".")
    )
    improved_bullets = [
        f"[STAR Impact] {h}" for h in highlights[:2]
    ] or [
        f"[Add Proof] Quantify your core {cand_skills[0] if cand_skills else role} project with scale, speed, or user-outcome metrics."
    ]

    provider_label = "Deterministic ATS Scorer (Free No-Key Mode)"
    if (gemini_api_key or "").strip() or (groq_api_key or "").strip():
        llm_prompt = (
            "Rewrite ONLY a 2-sentence ATS summary and 2 bullet suggestions strictly from these real resume facts without inventing metrics:\n"
            f"Role: {role}\nSkills: {', '.join(cand_skills)}\nMissing JD Keywords: {', '.join(missing_keywords[:5])}\nResume:\n{text[:3000]}"
        )
        llm_out = None
        if (groq_api_key or "").strip():
            llm_out = _call_groq_chat("Be factual and concise.", [{"role": "user", "content": llm_prompt}], api_key=groq_api_key)
            if llm_out:
                provider_label = f"Groq ({llm_out['model']}) + ATS Audit"
        if llm_out is None and (gemini_api_key or "").strip():
            llm_out = _call_gemini_chat("Be factual and concise.", [{"role": "user", "content": llm_prompt}], api_key=gemini_api_key)
            if llm_out:
                provider_label = f"Gemini ({llm_out['model']}) + ATS Audit"
        if llm_out and llm_out.get("reply"):
            summary_suggestion = llm_out["reply"][:800]

    return {
        "overall_score": overall_score,
        "grade": grade,
        "ats_verdict": verdict,
        "word_count": words,
        "jd_match_pct": jd_match_pct,
        "subscores": {
            "contact": {"score": contact_score, "max": 15, "label": "Contact & Profiles", "tip": "Email, phone, LinkedIn, GitHub/portfolio"},
            "structure": {"score": struct_score, "max": 15, "label": "ATS Sections & Structure", "tip": "Summary, Experience, Skills, Education, Projects"},
            "impact": {"score": impact_score, "max": 25, "label": "Action Verbs & Metrics", "tip": f"{len(verbs_found)} verb(s), {len(metrics_found)} metric(s) found"},
            "keywords": {"score": kw_score, "max": 35, "label": "Role & JD Keywords", "tip": f"{len(matched_keywords)} matched keyword(s)"},
            "formatting": {"score": fmt_score, "max": 10, "label": "Formatting Cleanliness", "tip": f"{words} words, {len(lines)} clean lines"},
        },
        "matched_keywords": matched_keywords,
        "missing_keywords": missing_keywords,
        "strengths": strengths,
        "improvements": improvements,
        "summary_suggestion": summary_suggestion,
        "improved_bullets": improved_bullets,
        "provider": provider_label,
    }


_ATS_HEADING_MAP = [
    ("summary", re.compile(r"^(?:professional\s+)?(?:summary|profile|objective|about(?:\s+me)?)\b[:\-]*$", re.IGNORECASE)),
    ("skills", re.compile(r"^(?:technical\s+|core\s+)?(?:skills|technologies|tech\s+stack|competencies|tools)\b[:\-]*$", re.IGNORECASE)),
    ("experience", re.compile(r"^(?:work\s+|professional\s+)?(?:experience|employment(?:\s+history)?|career(?:\s+history)?|internships?)\b[:\-]*$", re.IGNORECASE)),
    ("projects", re.compile(r"^(?:key\s+|selected\s+|academic\s+)?projects?\b[:\-]*$", re.IGNORECASE)),
    ("education", re.compile(r"^(?:education|academic(?:\s+background)?|qualifications?)\b[:\-]*$", re.IGNORECASE)),
    ("certifications", re.compile(r"^(?:certifications?|licenses?|awards?|achievements?|publications?)\b[:\-]*$", re.IGNORECASE)),
]

_ROLE_KEYWORD_HINTS = [
    "Full Stack Engineer",
    "Full-Stack Developer",
    "Backend Engineer",
    "Frontend Engineer",
    "Software Engineer",
    "Software Developer",
    "Data Scientist",
    "Machine Learning Engineer",
    "AI Engineer",
    "DevOps Engineer",
    "Site Reliability Engineer",
    "Product Manager",
    "Data Analyst",
    "Mobile Engineer",
]


def _split_resume_into_ats_sections(text: str) -> Dict[str, List[str]]:
    sections: Dict[str, List[str]] = {
        "header": [],
        "summary": [],
        "skills": [],
        "experience": [],
        "projects": [],
        "education": [],
        "certifications": [],
    }
    current = "header"
    for raw_line in (text or "").splitlines():
        line = " ".join(raw_line.split()).strip()
        if not line:
            continue
        clean_heading = re.sub(r"[:|\-]+$", "", line).strip()
        matched_section = ""
        if len(clean_heading.split()) <= 5:
            for key, pat in _ATS_HEADING_MAP:
                if pat.match(clean_heading):
                    matched_section = key
                    break
        if matched_section:
            current = matched_section
            continue
        sections[current].append(line)
    return sections


def _parse_experience_entries(
    exp_lines: Sequence[str],
    highlights: Sequence[str],
    fallback_role: str,
    years_exp: str,
) -> List[Dict[str, str]]:
    entries: List[Dict[str, str]] = []
    cur: Optional[Dict[str, Any]] = None
    for line in exp_lines:
        is_bullet = bool(re.match(r"^[-•*▪◦]\s+", line))
        clean = re.sub(r"^[-•*▪◦]\s*", "", line).strip()
        if not clean:
            continue
        looks_like_header = (not is_bullet) and (
            bool(re.search(r"\b(199\d|20[0-3]\d|present)\b", clean, re.IGNORECASE))
            or (" - " in clean or " — " in clean or " | " in clean or " @ " in clean)
        )
        if looks_like_header:
            if cur:
                entries.append({
                    "id": f"exp-{len(entries) + 1}",
                    "role": cur["role"],
                    "company": cur["company"],
                    "period": cur["period"],
                    "bullets": "\n".join(cur["bullets"]),
                })
            period_m = re.search(
                r"\(?\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+)?(?:199\d|20[0-3]\d)\s*[-–—to]+\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4})\)?",
                clean,
                re.IGNORECASE,
            )
            period = period_m.group(0).strip("()") if period_m else (f"{years_exp} yrs" if years_exp else "")
            head_wo_date = re.sub(r"\([^)]*\)$", "", clean).replace(period, "").strip(" -—|,")
            parts = [p.strip() for p in re.split(r"\s+(?:—|-|\||@|at)\s+", head_wo_date, maxsplit=1) if p.strip()]
            role_part = parts[0] if parts else fallback_role
            comp_part = parts[1] if len(parts) > 1 else "Previous Team"
            cur = {"role": role_part[:80], "company": comp_part[:80], "period": period[:40], "bullets": []}
        else:
            if cur is None:
                cur = {"role": fallback_role, "company": "Experience Highlights", "period": "", "bullets": []}
            cur["bullets"].append(clean)

    if cur and (cur["bullets"] or cur["role"]):
        entries.append({
            "id": f"exp-{len(entries) + 1}",
            "role": cur["role"],
            "company": cur["company"],
            "period": cur["period"],
            "bullets": "\n".join(cur["bullets"]),
        })
    if not entries and highlights:
        entries.append({
            "id": "exp-1",
            "role": fallback_role,
            "company": "Verified Resume Highlights",
            "period": f"{years_exp} yrs" if years_exp else "Recent",
            "bullets": "\n".join(highlights[:4]),
        })
    return entries


def _parse_project_entries(proj_lines: Sequence[str], skills: Sequence[str]) -> List[Dict[str, str]]:
    entries: List[Dict[str, str]] = []
    cur: Optional[Dict[str, Any]] = None
    for line in proj_lines:
        is_bullet = bool(re.match(r"^[-•*▪◦]\s+", line))
        clean = re.sub(r"^[-•*▪◦]\s*", "", line).strip()
        if not clean:
            continue
        if not is_bullet and (len(clean) < 110 or "(" in clean or "|" in clean):
            if cur:
                entries.append({
                    "id": f"proj-{len(entries) + 1}",
                    "name": cur["name"],
                    "tech": cur["tech"],
                    "bullets": "\n".join(cur["bullets"]),
                })
            tech_m = re.search(r"\(([^)]+)\)", clean)
            tech = tech_m.group(1).strip() if tech_m else ", ".join(list(skills)[:4])
            name = re.sub(r"\([^)]+\)", "", clean).strip(" -—|:")
            cur = {"name": (name or "Project")[:90], "tech": tech[:90], "bullets": []}
        else:
            if cur is None:
                cur = {"name": "Key Project", "tech": ", ".join(list(skills)[:4]), "bullets": []}
            cur["bullets"].append(clean)
    if cur:
        entries.append({
            "id": f"proj-{len(entries) + 1}",
            "name": cur["name"],
            "tech": cur["tech"],
            "bullets": "\n".join(cur["bullets"]),
        })
    return entries


def _compile_ats_resume_text(draft: Dict[str, Any]) -> str:
    contacts = " | ".join(
        str(draft.get(k) or "").strip()
        for k in ("email", "phone", "location", "linkedin", "github", "portfolio")
        if str(draft.get(k) or "").strip()
    )
    exp_blocks: List[str] = []
    for item in draft.get("experience") or []:
        bullets = [
            f"- {ln.strip().lstrip('-•* ')}"
            for ln in str(item.get("bullets") or "").splitlines()
            if ln.strip()
        ]
        period = f" ({item.get('period')})" if item.get("period") else ""
        head = f"{item.get('role') or 'Role'} — {item.get('company') or 'Team'}{period}"
        exp_blocks.append(head + ("\n" + "\n".join(bullets) if bullets else ""))

    proj_blocks: List[str] = []
    for item in draft.get("projects") or []:
        bullets = [
            f"- {ln.strip().lstrip('-•* ')}"
            for ln in str(item.get("bullets") or "").splitlines()
            if ln.strip()
        ]
        tech = f" ({item.get('tech')})" if item.get("tech") else ""
        head = f"{item.get('name') or 'Project'}{tech}"
        proj_blocks.append(head + ("\n" + "\n".join(bullets) if bullets else ""))

    parts = [
        str(draft.get("name") or "Candidate").strip(),
        contacts,
        "",
        "SUMMARY",
        str(draft.get("summary") or "").strip(),
        "",
        "SKILLS",
        str(draft.get("skills") or "").strip(),
        "",
        "EXPERIENCE",
        "\n\n".join(exp_blocks).strip(),
        "",
        "PROJECTS",
        "\n\n".join(proj_blocks).strip(),
        "",
        "EDUCATION",
        str(draft.get("education") or "").strip(),
    ]
    if str(draft.get("certifications") or "").strip():
        parts.extend(["", "CERTIFICATIONS", str(draft.get("certifications") or "").strip()])
    return re.sub(r"\n{3,}", "\n\n", "\n".join(parts)).strip()


def _infer_target_role(text: str, prof: Dict[str, Any], skills: Sequence[str]) -> str:
    explicit = str(prof.get("target_role") or "").strip()
    if explicit:
        return explicit
    for role in _ROLE_KEYWORD_HINTS:
        if role.lower() in (text or "").lower():
            return role
    low_skills = {s.lower() for s in skills}
    if {"fastapi", "django", "postgresql", "kubernetes"} & low_skills:
        return "Backend Engineer"
    if {"react", "typescript", "next.js", "tailwind"} & low_skills:
        return "Frontend / Full Stack Engineer"
    if {"pytorch", "tensorflow", "llm", "machine learning"} & low_skills:
        return "AI / Machine Learning Engineer"
    return "Software Engineer"


def build_profile_from_resume(
    resume_text: str = "",
    target_role: str = "",
    target_location: str = "",
    profile: Optional[Dict[str, Any]] = None,
    available_jobs: Sequence[Dict[str, Any]] = (),
    boards: Sequence[Dict[str, Any]] = (),
    discover_live_jobs: bool = True,
    gemini_api_key: str = "",
    groq_api_key: str = "",
) -> Dict[str, Any]:
    """Extract profile + structure details under standard ATS headings + match available jobs."""
    prof = dict(profile or {})
    text = (resume_text or str(prof.get("resume_text") or "")).strip()
    structured = extract_structured_profile_from_resume(text)
    prof_skills = prof.get("skills") or [
        s.strip() for s in str(prof.get("skills_summary") or "").split(",") if s.strip()
    ]
    evidence = parse_resume_evidence(
        text,
        skills=list(dict.fromkeys([*(structured.get("skills") or []), *prof_skills])),
        college_hint=str(prof.get("college") or structured.get("college") or ""),
    )
    skills = list(evidence.get("skills") or structured.get("skills") or prof_skills)
    inferred_role = (target_role or "").strip() or _infer_target_role(text, prof, skills)
    loc = (target_location or str(prof.get("target_location") or "")).strip() or "India & Worldwide / Remote"

    cand_name = (
        structured.get("candidate_name")
        or (str(prof.get("candidate_name") or "").strip() if prof.get("candidate_name") != "Guest Builder" else "")
        or "Candidate"
    )
    cand_email = structured.get("candidate_email") or str(prof.get("candidate_email") or "").strip()
    phone = structured.get("phone") or str(prof.get("phone") or "").strip()
    linkedin_url = structured.get("linkedin_url") or str(prof.get("linkedin_url") or "").strip()
    github_url = structured.get("github_url") or str(prof.get("github_url") or "").strip()
    portfolio_url = structured.get("portfolio_url") or str(prof.get("portfolio_url") or "").strip()
    college = structured.get("college") or evidence.get("college") or str(prof.get("college") or "").strip()
    degree = structured.get("degree") or str(prof.get("degree") or "").strip()
    grad_year = structured.get("graduation_year") or str(prof.get("graduation_year") or "").strip()
    years_exp = structured.get("years_experience") or str(prof.get("years_experience") or "").strip()

    sections = _split_resume_into_ats_sections(text)
    summary_text = " ".join(sections.get("summary") or []).strip()
    if not summary_text:
        summary_text = structured.get("cover_pitch") or (
            f"{inferred_role} skilled in {', '.join(skills[:6]) or 'software engineering'}"
            + (f" ({college})" if college else "")
            + "."
        )

    highlights = list(evidence.get("highlights") or [])
    exp_entries = _parse_experience_entries(sections.get("experience") or [], highlights, inferred_role, years_exp)
    proj_entries = _parse_project_entries(sections.get("projects") or [], skills)
    edu_line = " · ".join(sections.get("education") or []).strip() or " · ".join(
        part for part in (degree, college, f"({grad_year})" if grad_year else "") if part
    )
    cert_line = "\n".join(sections.get("certifications") or []).strip()

    ats_draft: Dict[str, Any] = {
        "name": cand_name if cand_name != "Candidate" else "",
        "email": cand_email,
        "phone": phone,
        "location": loc,
        "linkedin": linkedin_url,
        "github": github_url,
        "portfolio": portfolio_url,
        "targetRole": inferred_role,
        "summary": summary_text,
        "skills": ", ".join(skills),
        "experience": exp_entries,
        "projects": proj_entries,
        "education": edu_line,
        "certifications": cert_line,
    }
    compiled_resume = _compile_ats_resume_text(ats_draft)

    built_profile: Dict[str, Any] = {
        "candidate_name": cand_name,
        "candidate_email": cand_email,
        "phone": phone,
        "target_role": inferred_role,
        "target_location": loc,
        "india_priority": bool(prof.get("india_priority", True)),
        "skills": skills,
        "skills_summary": ", ".join(skills),
        "college": college,
        "degree": degree,
        "graduation_year": grad_year,
        "years_experience": years_exp,
        "linkedin_url": linkedin_url,
        "github_url": github_url,
        "portfolio_url": portfolio_url,
        "cover_pitch": summary_text,
        "resume_text": compiled_resume or text,
        "raw_resume_text": text,
    }
    application_vault: Dict[str, Any] = {
        "phone": phone,
        "city": loc,
        "linkedin_url": linkedin_url,
        "github_url": github_url,
        "portfolio_url": portfolio_url,
        "current_title": inferred_role,
        "years_experience": years_exp,
        "degree": degree,
        "graduation_year": grad_year,
        "cover_pitch": summary_text,
    }

    ats_audit = score_resume_ats(
        resume_text=compiled_resume or text,
        target_role=inferred_role,
        profile=built_profile,
        gemini_api_key=gemini_api_key,
        groq_api_key=groq_api_key,
    )

    candidate_jobs = [dict(j) for j in available_jobs if isinstance(j, dict)]
    sources_scanned: List[str] = ["Workspace Jobs"] if candidate_jobs else []
    if discover_live_jobs:
        try:
            hunt = run_public_job_hunt(
                target_role=inferred_role,
                target_location=loc,
                india_priority=bool(built_profile.get("india_priority", True)),
                candidate_name=cand_name,
                candidate_email=cand_email,
                skills=skills,
                college=college,
                resume_text=compiled_resume or text,
                boards=list(boards)[:8],
                include_public_apis=True,
                include_referrers=False,
                max_results=8,
            )
            sources_scanned.extend(hunt.get("sources_scanned") or [])
            seen = {
                (str(j.get("source_url") or "") or f"{j.get('title')}::{j.get('company')}").lower()
                for j in candidate_jobs
            }
            for live_j in hunt.get("jobs") or []:
                key = (str(live_j.get("source_url") or "") or f"{live_j.get('title')}::{live_j.get('company')}").lower()
                if key not in seen:
                    seen.add(key)
                    candidate_jobs.append(live_j)
        except Exception:
            pass

    matched_jobs: List[Dict[str, Any]] = []
    for raw in candidate_jobs[:16]:
        details = dict(raw.get("details") or {})
        jd_text = "\n".join(
            part for part in (
                str(details.get("jd_snippet") or ""),
                str(raw.get("notes") or ""),
                str(raw.get("title") or ""),
            ) if part
        )
        analysis = analyze_job_vs_resume(
            title=str(raw.get("title") or inferred_role),
            company=str(raw.get("company") or "Hiring Team"),
            location=str(raw.get("location") or loc),
            jd_text=jd_text,
            source_url=sanitize_http_url(str(raw.get("source_url") or "")),
            profile=built_profile,
        )
        merged_details = {
            **details,
            "source": raw.get("source") or details.get("source") or "Workspace",
            "matched_skills": analysis["matched_skills"],
            "missing_skills": analysis["missing_skills"],
            "tailored_bullets": analysis["tailored_bullets"],
            "jd_snippet": jd_text[:6000],
            "application_email": details.get("application_email") or analysis["application_email"],
            "referral_drafts": details.get("referral_drafts") or [
                {
                    "referrer_name": f"{analysis['company']} Insider",
                    "subject": f"Referral request: {analysis['title']}",
                    "body": analysis["referral_note"],
                }
            ],
        }
        seed_raw = f"{analysis['company']}|{analysis['title']}"
        job_id = raw.get("id") or f"match-{hashlib.sha1(seed_raw.encode('utf-8')).hexdigest()[:10]}"
        matched_jobs.append({
            **raw,
            "id": job_id,
            "title": analysis["title"],
            "company": analysis["company"],
            "location": analysis["location"],
            "status": raw.get("status") if raw.get("status") in {"ready_to_send", "applied"} else "ready_to_send",
            "match_score": analysis["match_score"],
            "matched_skills": analysis["matched_skills"],
            "missing_skills": analysis["missing_skills"],
            "freshness_label": raw.get("freshness_label") or "ATS Matched",
            "notes": raw.get("notes") or f"Matched skills: {', '.join(analysis['matched_skills']) or inferred_role}",
            "details": merged_details,
        })

    matched_jobs.sort(key=lambda j: int(j.get("match_score") or 0), reverse=True)
    summary = (
        f"Built ATS profile for {cand_name} ({inferred_role} · {len(skills)} skills · "
        f"ATS Score {ats_audit['overall_score']}/100 Grade {ats_audit['grade']}) and "
        f"matched {len(matched_jobs)} available role(s)."
    )
    return {
        "built_profile": built_profile,
        "application_vault": application_vault,
        "ats_builder_draft": ats_draft,
        "compiled_ats_resume": compiled_resume,
        "ats_audit": ats_audit,
        "matched_jobs": matched_jobs,
        "sources_scanned": list(dict.fromkeys(sources_scanned)),
        "summary": summary,
    }


def run_career_ai_agent(
    message: str,
    profile: Optional[Dict[str, Any]] = None,
    jobs: Sequence[Dict[str, Any]] = (),
    history: Sequence[Dict[str, str]] = (),
    boards: Sequence[Dict[str, Any]] = (),
    portal_mode: str = "",
    gemini_api_key: str = "",
    groq_api_key: str = "",
    preferred_provider: str = "auto",
) -> Dict[str, Any]:
    """Execute live backend career tools + optionally synthesize via Gemini or Groq LLM."""
    text = (message or "").strip()
    lower = text.lower()
    prof = dict(profile or {})
    resume_skills = prof.get("skills") or [
        s.strip() for s in str(prof.get("skills_summary") or "").split(",") if s.strip()
    ]
    tool_trace: List[Dict[str, Any]] = []
    tool_findings: List[str] = []
    actions: Dict[str, Any] = {}

    is_page_copilot = (
        "answer this question using the loaded webpage" in lower
        or "\nwebpage content:" in lower
    )

    urls = [] if is_page_copilot else _URL_IN_TEXT_RE.findall(text)
    if is_page_copilot:
        parts = re.split(r"\n+webpage content:\s*", text, maxsplit=1, flags=re.IGNORECASE)
        header_block = parts[0]
        page_ctx = parts[1].strip() if len(parts) > 1 else ""
        header_lines = [ln.strip() for ln in header_block.splitlines() if ln.strip()]
        first_line = header_lines[0] if header_lines else text
        page_label = ""
        if "(" in first_line and "): " in first_line:
            page_label = first_line.split("(", 1)[1].split("):", 1)[0].strip()
            question_part = first_line.split("): ", 1)[1].strip()
        else:
            question_part = first_line
        fields_line = next((ln for ln in header_lines if ln.lower().startswith("detected form fields")), "")
        field_items = []
        if ":" in fields_line:
            raw_fields = fields_line.split(":", 1)[1].strip()
            if raw_fields and raw_fields.lower() != "none":
                field_items = [item.strip() for item in raw_fields.split(",") if item.strip()]
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", page_ctx) if s.strip()]
        stop_words = {
            "what", "this", "page", "from", "with", "that", "have", "about",
            "summarize", "summary", "explain", "fields", "form", "loaded", "using",
        }
        keywords = [w for w in re.findall(r"[a-z0-9_+-]{3,}", question_part.lower()) if w not in stop_words]
        matched_sentences = [s for s in sentences if any(k in s.lower() for k in keywords)][:5]
        excerpt_lines = matched_sentences or sentences[:5]
        tool_trace.append({
            "agent": "Comet Page Copilot",
            "tool": "page_copilot",
            "status": "done",
            "summary": f"Analyzed {page_label[:60] or 'loaded webpage'} ({len(field_items)} detected field(s)).",
        })
        copilot_parts = [f"Page Copilot — {page_label or 'Loaded Webpage'}\nQuestion: {question_part}"]
        if field_items:
            copilot_parts.append(
                f"Detected Form Fields ({len(field_items)}):\n- " + "\n- ".join(field_items)
            )
        elif fields_line:
            copilot_parts.append(fields_line)
        if excerpt_lines:
            copilot_parts.append("Relevant Page Details:\n- " + "\n- ".join(line[:280] for line in excerpt_lines))
        elif page_ctx:
            copilot_parts.append(f"Page Excerpt:\n{page_ctx[:700]}")
        tool_findings.append("\n\n".join(copilot_parts))

    if urls:
        target_url = urls[0].rstrip(".,;)")
        try:
            page = inspect_public_url(target_url)
            jd_text = str(page.get("cleanText") or "")
            page_title = str(page.get("page_title") or target_url)
            company_guess = _extract_company_hint(f"{page_title} {target_url}") or "Hiring Team"
            analysis = analyze_job_vs_resume(
                title=page_title[:100],
                company=company_guess,
                location=str(prof.get("target_location") or "India / Remote"),
                jd_text=jd_text,
                source_url=page.get("final_url") or target_url,
                profile=prof,
            )
            seed_id = hashlib.sha1(target_url.encode("utf-8")).hexdigest()[:12]
            job_card = {
                "id": f"url-{seed_id}",
                "title": analysis["title"],
                "company": analysis["company"],
                "location": analysis["location"],
                "source": "Inspected URL",
                "source_url": page.get("final_url") or target_url,
                "status": "ready_to_send",
                "match_score": analysis["match_score"],
                "matched_skills": analysis["matched_skills"],
                "freshness_label": "Inspected Live",
                "notes": jd_text[:280],
                "details": {
                    "source": "Inspected URL",
                    "matched_skills": analysis["matched_skills"],
                    "freshness_label": "Inspected Live",
                    "application_email": analysis["application_email"],
                    "referral_leads": [],
                    "referral_drafts": [
                        {
                            "referrer_name": f"{analysis['company']} Insider",
                            "subject": f"Referral request: {analysis['title']}",
                            "body": analysis["referral_note"],
                        }
                    ],
                },
            }
            actions["add_jobs"] = [job_card]
            tool_trace.append({
                "agent": "URL & JD Inspector",
                "tool": "url_inspector",
                "status": "done",
                "summary": f"Fetched {page_title[:60]} ({analysis['match_score']}% match, {len(analysis['missing_skills'])} gap(s)).",
            })
            tool_findings.append(
                f"Inspected Job Page: {page_title} ({page.get('final_url')})\n"
                f"Match Score: {analysis['match_score']}%\n"
                f"Matched Skills: {', '.join(analysis['matched_skills']) or 'None explicitly matched'}\n"
                f"Missing / Keywords to Address: {', '.join(analysis['missing_skills']) or 'No obvious skill gaps'}\n"
                f"Tailored Bullets:\n- " + "\n- ".join(analysis["tailored_bullets"]) + "\n"
                f"Excerpt: {jd_text[:500]}"
            )
        except Exception as exc:
            tool_trace.append({
                "agent": "URL & JD Inspector",
                "tool": "url_inspector",
                "status": "blocked",
                "summary": f"Blocked or unreachable URL: {exc}",
            })
            tool_findings.append(f"URL inspection blocked or failed for {target_url}: {exc}")

    wants_profile_build = (
        not is_page_copilot
        and any(
            k in lower
            for k in (
                "build profile",
                "build my profile",
                "from my resume",
                "from resume",
                "uploaded resume",
                "ats headings",
                "structure my resume",
                "match my resume",
                "matching jobs",
                "apply as per",
                "available jobs",
            )
        )
    )
    wants_ats_score = (
        not is_page_copilot
        and not wants_profile_build
        and any(k in lower for k in ("ats score", "resume score", "score my resume", "ats audit", "audit my resume"))
    )
    wants_referrals = False if is_page_copilot else any(k in lower for k in ("referral", "refer ", "referrer", "insider", "alumni", "dm "))
    wants_hunt = (
        not is_page_copilot
        and not wants_profile_build
        and any(k in lower for k in ("find ", "hunt ", "search jobs", "openings", "job ", "jobs ", "roles ", "hiring "))
        and not urls
        and not wants_referrals
    )
    wants_tailor = (
        not is_page_copilot
        and not wants_ats_score
        and not wants_profile_build
        and any(k in lower for k in ("tailor", "resume", "cv", "bullet", "cover letter", "gap", "rewrite"))
    )
    wants_research = (
        not is_page_copilot
        and any(k in lower for k in ("research", "salary", "ctc", "culture", "interview process", "compare", "web search"))
        and not wants_hunt
        and not urls
    )

    company_hint = _extract_company_hint(text)

    if wants_profile_build and not urls:
        built = build_profile_from_resume(
            resume_text=str(prof.get("resume_text") or ""),
            target_role=str(prof.get("target_role") or ""),
            target_location=str(prof.get("target_location") or "India & Worldwide / Remote"),
            profile=prof,
            available_jobs=jobs,
            boards=boards,
            discover_live_jobs=True,
            gemini_api_key=gemini_api_key,
            groq_api_key=groq_api_key,
        )
        actions["built_profile"] = built["built_profile"]
        actions["application_vault"] = built["application_vault"]
        actions["ats_builder_draft"] = built["ats_builder_draft"]
        actions["compiled_ats_resume"] = built["compiled_ats_resume"]
        actions["ats_audit"] = built["ats_audit"]
        if built["matched_jobs"]:
            actions["add_jobs"] = built["matched_jobs"][:8]
        tool_trace.append({
            "agent": "Auto Profile & ATS Builder",
            "tool": "profile_builder",
            "status": "done",
            "summary": built["summary"],
        })
        top_matches_str = "\n".join(
            f"- {j['title']} @ {j['company']} ({j.get('match_score')}% match · Matched: {', '.join(j.get('matched_skills') or []) or 'Role Fit'})"
            for j in built["matched_jobs"][:5]
        ) or "- No live openings returned yet; your ATS profile and headings are saved."
        bp = built["built_profile"]
        tool_findings.append(
            f"Auto-Built Profile & ATS Headings ({bp.get('candidate_name')} · {bp.get('target_role')} · "
            f"ATS Score {built['ats_audit']['overall_score']}/100):\n"
            f"Skills: {bp.get('skills_summary') or 'Upload resume first'}\n"
            f"Headings Structured: SUMMARY, SKILLS, EXPERIENCE ({len(built['ats_builder_draft'].get('experience') or [])}), "
            f"PROJECTS ({len(built['ats_builder_draft'].get('projects') or [])}), EDUCATION\n\n"
            f"Top Matched Available Jobs (Ready to Apply):\n{top_matches_str}"
        )

    if wants_referrals:
        comp = company_hint or (jobs[0].get("company") if jobs else "") or "Stripe"
        role_arg = str(prof.get("target_role") or "Software Engineer")
        try:
            leads = find_company_referrers(comp, target_role=role_arg, college=str(prof.get("college") or ""), max_results=4)
        except Exception:
            leads = []
        evidence = parse_resume_evidence(str(prof.get("resume_text") or ""), skills=resume_skills, college_hint=str(prof.get("college") or ""))
        drafts = [
            build_tailored_referral_message({"title": role_arg, "company": comp, "matched_skills": evidence.get("skills")[:4]}, ld, prof, evidence)
            for ld in (leads or [{"company": comp, "name": f"{comp} Insider / Team Lead", "email": "", "reason": "Direct outreach", "profile_or_post_url": ""}])
        ]
        actions["referral_drafts"] = drafts
        tool_trace.append({
            "agent": "Warm Referral Agent",
            "tool": "referrer_finder",
            "status": "done",
            "summary": f"Found {len(leads)} lead(s) at {comp} & drafted outreach message(s).",
        })
        lead_lines = "\n".join(
            f"- {ld.get('name')} ({ld.get('reason', 'Employee')}) — {ld.get('profile_or_post_url') or ld.get('email') or ld.get('linkedin_query', '')}"
            for ld in leads
        )
        tool_findings.append(
            f"Referrers at {comp}:\n{lead_lines or '- LinkedIn people search ready'}\n\nReady-to-Send Referral Note:\n{drafts[0]['body']}"
        )

    if wants_hunt:
        hunt_boards = list(boards)
        if company_hint:
            slug = re.sub(r"[^a-z0-9]+", "", company_hint.lower())
            if not any(str(b.get("company", "")).lower() == company_hint.lower() for b in hunt_boards):
                hunt_boards = [{"company": company_hint, "provider": "greenhouse", "slug": slug, "region": "Custom"}] + hunt_boards
        hunt_res = run_public_job_hunt(
            target_role=str(prof.get("target_role") or "Software Engineer"),
            target_location=str(prof.get("target_location") or "India & Worldwide / Remote"),
            india_priority=bool(prof.get("india_priority", True)),
            candidate_name=str(prof.get("candidate_name") or "Candidate"),
            candidate_email=str(prof.get("candidate_email") or ""),
            skills=resume_skills,
            college=str(prof.get("college") or ""),
            resume_text=str(prof.get("resume_text") or ""),
            boards=hunt_boards[:8],
            include_public_apis=True,
            include_referrers=True,
            max_results=8,
        )
        discovered = hunt_res.get("jobs") or []
        if company_hint:
            matched_comp = [j for j in discovered if company_hint.lower() in str(j.get("company", "")).lower()]
            if matched_comp:
                discovered = matched_comp + [j for j in discovered if j not in matched_comp]
        actions["add_jobs"] = discovered
        tool_trace.append({
            "agent": "Multi-Portal Job Scout",
            "tool": "job_scout",
            "status": "done",
            "summary": f"Discovered {len(discovered)} live opening(s) across {', '.join((hunt_res.get('sources_scanned') or [])[:4])}.",
        })
        top_lines = "\n".join(
            f"- {j['title']} @ {j['company']} ({j.get('location')}, {j.get('freshness_label')}, {j.get('match_score')}% match) -> {j.get('source_url')}"
            for j in discovered[:6]
        )
        tool_findings.append(
            f"Live Openings Queued to Ready to send ({len(discovered)}):\n{top_lines or 'No exact roles matched on the selected boards right now.'}"
        )

    if wants_tailor and not urls:
        ref_job = dict(jobs[0]) if jobs else {}
        analysis = analyze_job_vs_resume(
            title=str(ref_job.get("title") or prof.get("target_role") or "Target Role"),
            company=company_hint or str(ref_job.get("company") or "Target Company"),
            location=str(ref_job.get("location") or prof.get("target_location") or "India / Remote"),
            jd_text=text + "\n" + str(ref_job.get("notes") or ""),
            source_url=sanitize_http_url(str(ref_job.get("source_url") or "")),
            profile=prof,
        )
        tool_trace.append({
            "agent": "Resume & ATS Tailor Agent",
            "tool": "resume_tailor",
            "status": "done",
            "summary": f"Matched {len(analysis['matched_skills'])} skill(s) & drafted ATS bullets for {analysis['title']} @ {analysis['company']}.",
        })
        tool_findings.append(
            f"ATS Resume Tailoring ({analysis['title']} @ {analysis['company']} — {analysis['match_score']}% match):\n"
            f"Matched: {', '.join(analysis['matched_skills']) or 'Update your resume/skills first'}\n"
            f"Missing Keywords: {', '.join(analysis['missing_skills']) or 'None flagged'}\n"
            f"Tailored Resume Bullets:\n- " + "\n- ".join(analysis["tailored_bullets"]) + "\n\n"
            f"Draft Application Letter:\n{analysis['cover_letter']}"
        )

    if wants_ats_score and not urls:
        ats = score_resume_ats(
            resume_text=str(prof.get("resume_text") or ""),
            target_role=str(prof.get("target_role") or "Software Engineer"),
            job_description=str((jobs[0].get("details") or {}).get("jd_snippet") or jobs[0].get("notes") or "") if jobs else "",
            profile=prof,
            gemini_api_key=gemini_api_key,
            groq_api_key=groq_api_key,
        )
        actions["ats_audit"] = ats
        tool_trace.append({
            "agent": "ATS Resume Scorer",
            "tool": "ats_scorer",
            "status": "done",
            "summary": f"Scored resume at {ats['overall_score']}/100 ({ats['grade']} — {ats['ats_verdict']}).",
        })
        tool_findings.append(
            f"ATS Resume Audit: {ats['overall_score']}/100 (Grade {ats['grade']} — {ats['ats_verdict']})\n"
            + "\n".join(f"• {v['label']}: {v['score']}/{v['max']} ({v['tip']})" for v in ats["subscores"].values())
            + f"\nMatched Keywords: {', '.join(ats['matched_keywords']) or 'None'}\n"
            + f"Missing Keywords: {', '.join(ats['missing_keywords']) or 'None'}\n"
            + "Top Fixes:\n- "
            + "\n- ".join(ats["improvements"] or ["Ready to export & apply!"])
        )

    if wants_research:
        try:
            search_out = web_search(text, max_results=5)
            results = search_out.get("results") or []
        except Exception:
            results = []
        tool_trace.append({
            "agent": "Web Research Agent",
            "tool": "web_research",
            "status": "done",
            "summary": f"Fetched {len(results)} live web result(s).",
        })
        if results:
            res_lines = "\n".join(f"- {r.get('title')}: {r.get('snippet')} ({r.get('url')})" for r in results[:5])
            tool_findings.append(f"Live Web Search Context:\n{res_lines}")

    resolved_portal_mode = (portal_mode or "").strip().lower()
    if not resolved_portal_mode and not is_page_copilot:
        if "workday" in lower:
            resolved_portal_mode = "workday"
        elif "naukri" in lower:
            resolved_portal_mode = "naukri"
        elif "linkedin" in lower:
            resolved_portal_mode = "linkedin"
        elif "hopin" in lower:
            resolved_portal_mode = "hopin"

    if not is_page_copilot and resolved_portal_mode in {"workday", "naukri", "linkedin", "hopin"}:
        kit = build_portal_bot_kit(resolved_portal_mode, prof, company_hint=company_hint, jobs=jobs)
        if kit:
            actions["portal_kit"] = kit
            tool_trace.append({
                "agent": kit["title"],
                "tool": f"{resolved_portal_mode}_kit",
                "status": "done",
                "summary": f"Generated {resolved_portal_mode.title()} outreach, links & autofill kit for {kit['company']}.",
            })
            tool_findings.append(kit["summary"])

    if not tool_trace:
        tool_trace.append({
            "agent": "Career Strategist",
            "tool": "profile_grounding",
            "status": "done",
            "summary": f"Loaded resume profile ({len(resume_skills)} skills, {len(jobs)} tracked roles).",
        })

    sys_prompt = (
        "You are NeuralJobs Executive Career AI — a practical multi-agent career assistant. "
        "Ground every answer strictly in the candidate's real resume, skills, and the live tool outputs provided below. "
        "Never invent fake employment history, degrees, metrics, or recruiter emails. Be crisp, structured, and actionable.\n\n"
        f"CANDIDATE PROFILE:\nName: {prof.get('candidate_name') or 'Candidate'} | Role: {prof.get('target_role') or 'Software Engineer'} | "
        f"Location: {prof.get('target_location') or 'India & Remote'} | Skills: {', '.join(resume_skills) or 'None listed'}\n"
        f"RESUME EXCERPT:\n{str(prof.get('resume_text') or 'Not uploaded yet.')[:4000]}\n\n"
        f"ACTIVE ROLES COUNT: {len(jobs)}\n\n"
        f"LIVE TOOL EXECUTION RESULTS:\n" + ("\n\n".join(tool_findings) if tool_findings else "No external web tool triggered for this turn.")
    )

    conv_messages = [
        {"role": str(m.get("role") or "user"), "content": str(m.get("content") or "")}
        for m in list(history)[-8:]
        if str(m.get("content") or "").strip()
    ]
    conv_messages.append({"role": "user", "content": text})

    pref = (preferred_provider or "auto").lower()
    llm_res = None
    llm_label = ""
    has_groq = bool((groq_api_key or os.getenv("GROQ_API_KEY", "")).strip())
    has_gemini = bool((gemini_api_key or os.getenv("GEMINI_API_KEY", "")).strip())

    if pref == "groq" and has_groq:
        llm_res = _call_groq_chat(sys_prompt, conv_messages, api_key=groq_api_key)
        llm_label = "Groq Llama 3.3 70B"
    elif pref == "gemini" and has_gemini:
        llm_res = _call_gemini_chat(sys_prompt, conv_messages, api_key=gemini_api_key)
        llm_label = "Gemini 2.5 Flash"

    if llm_res is None:
        if has_groq:
            llm_res = _call_groq_chat(sys_prompt, conv_messages, api_key=groq_api_key)
            llm_label = "Groq Llama 3.3 70B"
        if llm_res is None and has_gemini:
            llm_res = _call_gemini_chat(sys_prompt, conv_messages, api_key=gemini_api_key)
            llm_label = "Gemini 2.5 Flash"

    if llm_res and llm_res.get("reply"):
        return {
            "reply": llm_res["reply"],
            "provider": f"{llm_label} ({llm_res['model']}) + Live Tools",
            "tool_trace": tool_trace,
            "actions": actions,
        }

    if tool_findings:
        summary_reply = "\n\n".join(tool_findings)
    else:
        ev = parse_resume_evidence(str(prof.get("resume_text") or ""), skills=resume_skills, college_hint=str(prof.get("college") or ""))
        sk = ", ".join(ev.get("skills") or resume_skills) or "not uploaded yet"
        summary_reply = (
            f"Ready with your Career Context ({prof.get('candidate_name') or 'Candidate'} · {prof.get('target_role') or 'Any Role'} · Skills: {sk}).\n\n"
            "Try asking me to run live tools right now:\n"
            "• \"Find Python FastAPI jobs at Razorpay\"\n"
            "• \"Inspect https://boards.greenhouse.io/... against my resume\"\n"
            "• \"Find referrals at Stripe for Backend Engineer\"\n"
            "• \"Tailor my resume bullets and cover letter for Swiggy\"\n"
            "• Or paste a free Gemini / Groq API key above for open-ended conversational coaching."
        )

    return {
        "reply": summary_reply,
        "provider": "Live Tool-Use Career Agents (Free No-Key Mode)",
        "tool_trace": tool_trace,
        "actions": actions,
    }
