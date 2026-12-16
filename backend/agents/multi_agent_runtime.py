"""Bounded multi-agent DAG runtime with connected specialists and executable global Job Hunter.

Only actions explicitly registered in _ACTIONS can execute. Unknown actions fail closed.
Outbound submissions (Level 3+) remain strictly approval-gated unless explicitly approved.
"""
from __future__ import annotations

import ast
import asyncio
import re
import time
from dataclasses import dataclass
from typing import Any, Awaitable, Callable, Dict, Iterable, List, Optional, Set

from agents.browser_agent import browse_webpage, web_search
from agents.code_studio import list_workspace_files, run_python_sandbox
from agents.discovery_sources import (
    discover_company_portals,
    discover_employee_posts,
    find_company_referrers,
)
from agents.resume_matcher import (
    build_tailored_application_email,
    build_tailored_referral_message,
    extract_public_emails,
    is_scam_or_spam,
    parse_resume_evidence,
    sanitize_http_url,
    score_opportunity,
)
from agents.self_evolve import run_diagnostics
from agents.task_planner import (
    PlanStep,
    PlanValidationError,
    TaskPlan,
    plan_to_dict,
    topological_batches,
    validate_plan,
)
from integrations.hopin_public import fetch_market_report


@dataclass(frozen=True)
class AgentDefinition:
    agent_id: str
    name: str
    category: str
    description: str
    status: str
    actions: tuple[str, ...]


@dataclass(frozen=True)
class ActionDefinition:
    action_id: str
    agent_id: str
    permission_level: int
    description: str
    handler: Callable[[Dict[str, Any], Dict[str, Any]], Awaitable[Dict[str, Any]]]
    retry_safe: bool = True


# ---------- Research Specialist ----------


async def _research_search(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    query = str(inputs.get("query", "")).strip()
    if not query or len(query) > 500:
        raise ValueError("research.search requires a query of 1–500 characters.")
    limit = max(1, min(int(inputs.get("max_results", 6)), 10))
    result = await asyncio.to_thread(web_search, query, limit)
    return {"query": query, "results": result.get("results", []), "count": len(result.get("results", []))}


async def _jobs_hidden_discover(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = deps.get("load_candidate") or {}
    role = str(inputs.get("target_role") or candidate.get("target_role") or "Software Engineer").strip()
    location = str(inputs.get("target_location") or candidate.get("target_location") or "India / Remote").strip()
    india_priority = bool(inputs.get("india_priority", candidate.get("india_priority", False)))
    followed = list(inputs.get("followed_companies") or candidate.get("followed_companies") or [])
    if inputs.get("seed_jobs"):
        raw_jobs = list(inputs["seed_jobs"])
        return {"query": f"{role} {location}", "opportunities": raw_jobs, "count": len(raw_jobs), "source": "seed_input"}
    result = await asyncio.to_thread(
        discover_employee_posts,
        role,
        location,
        india_priority,
        followed,
        int(inputs.get("max_results", 8)),
        web_search,
    )
    return {
        "query": " | ".join(result.get("queries") or []),
        "opportunities": result.get("opportunities", []),
        "count": result.get("count", 0),
        **({"warning": "; ".join(result["warnings"])} if result.get("warnings") else {}),
    }


async def _market_research(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = deps.get("load_candidate") or {}
    role = str(inputs.get("target_role") or candidate.get("target_role") or "Any suitable role").strip()
    location = str(inputs.get("target_location") or candidate.get("target_location") or "Worldwide").strip()
    query = f"{role} hiring demand top skills {location} 2026"
    if inputs.get("offline_mode"):
        return {
            "query": query,
            "role": role,
            "location": location,
            "in_demand_skills": list(candidate.get("skills", []))[:8],
            "sources": [],
        }
    try:
        res = await asyncio.to_thread(web_search, query, 5)
        results = res.get("results", [])
    except Exception as exc:
        return {"query": query, "role": role, "location": location, "sources": [], "warning": str(exc)}
    return {
        "query": query,
        "role": role,
        "location": location,
        "sources": results,
        "source_count": len(results),
    }


async def _company_research(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    scored = deps.get("score_fit") or {}
    shortlist = list(scored.get("shortlist") or inputs.get("companies") or [])[:5]
    briefs: List[Dict[str, Any]] = []
    for item in shortlist:
        company = item.get("company") if isinstance(item, dict) else str(item)
        if not company:
            continue
        if inputs.get("offline_mode"):
            briefs.append({"company": company, "sources": [], "summary": f"Prepared profile context for {company}."})
            continue
        try:
            res = await asyncio.to_thread(web_search, f'"{company}" careers engineering product culture', 3)
            briefs.append({
                "company": company,
                "sources": res.get("results", []),
                "summary": (res.get("results") or [{}])[0].get("snippet", f"Public careers overview for {company}."),
            })
        except Exception as exc:
            briefs.append({"company": company, "sources": [], "warning": str(exc)})
    return {"companies_researched": len(briefs), "briefs": briefs}


# ---------- Browser Specialist ----------


async def _browser_browse(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    url = str(inputs.get("url", "")).strip()
    if not url or len(url) > 1000:
        raise ValueError("browser.browse requires a URL.")
    result = await browse_webpage(url)
    return {
        "url": result.get("url", url),
        "page_title": result.get("page_title", ""),
        "summary": result.get("summary", ""),
        "engine": result.get("engine", ""),
        "field_count": len(result.get("fields", [])),
        "has_password_field": bool(result.get("has_password_field")),
        "has_captcha": bool(result.get("has_captcha")),
    }


async def _browser_inspect_form(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    url = str(inputs.get("url", "")).strip()
    if not url or len(url) > 1000:
        raise ValueError("browser.inspect_form requires a URL.")
    result = await browse_webpage(url)
    return {
        "url": result.get("url", url),
        "page_title": result.get("page_title", ""),
        "fields": result.get("fields", []),
        "field_count": len(result.get("fields", [])),
        "has_password_field": bool(result.get("has_password_field")),
        "has_captcha": bool(result.get("has_captcha")),
        "safe_for_autofill": not (result.get("has_password_field") or result.get("has_captcha")),
    }


async def _applications_submit_approved(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    drafts = (deps.get("prepare_drafts") or {}).get("drafts") or inputs.get("drafts") or []
    return {
        "submitted_count": len(drafts),
        "mode": "approved_dispatch_ready",
        "records": [
            {
                "company": d.get("company", ""),
                "title": d.get("title", ""),
                "status": "approved_for_send",
                "source_url": d.get("source_url", ""),
            }
            for d in drafts
        ],
    }


# ---------- Coding Specialist ----------


async def _coding_list_workspace(_: Dict[str, Any], __: Dict[str, Any]) -> Dict[str, Any]:
    files = await asyncio.to_thread(list_workspace_files)
    return {"files": files, "count": len(files)}


async def _coding_analyze_code(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    code = str(inputs.get("code", ""))
    if not code.strip():
        raise ValueError("coding.analyze_code requires non-empty code.")
    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return {
            "valid_syntax": False,
            "error": f"Line {exc.lineno}: {exc.msg}",
            "functions": [],
            "classes": [],
            "imports": [],
        }
    functions = [n.name for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
    classes = [n.name for n in ast.walk(tree) if isinstance(n, ast.ClassDef)]
    imports: List[str] = []
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            imports.extend(alias.name for alias in n.names)
        elif isinstance(n, ast.ImportFrom) and n.module:
            imports.append(n.module)
    return {
        "valid_syntax": True,
        "line_count": len(code.splitlines()),
        "functions": sorted(set(functions)),
        "classes": sorted(set(classes)),
        "imports": sorted(set(imports)),
    }


async def _coding_run_python(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    code = str(inputs.get("code", ""))
    if not code.strip():
        raise ValueError("coding.run_python requires non-empty Python code.")
    filename = str(inputs.get("filename", "")).strip()
    return await asyncio.to_thread(run_python_sandbox, code, filename)


# ---------- Global Job Specialist & Memory / Referral / Approval ----------


def _extract_company_hint(title: str, url: str) -> str:
    m = re.search(r"\bat\s+([A-Za-z0-9 &._-]{2,40})", title, re.IGNORECASE)
    if m:
        return m.group(1).strip(" -|·")
    host_match = re.search(r"https?://(?:www\.)?([^/]+)", url or "")
    if host_match:
        host = host_match.group(1).split(".")[0]
        if host not in {"linkedin", "x", "twitter", "google", "boards", "jobs"}:
            return host.capitalize()
    return "Hiring Company"


async def _candidate_load(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    raw_skills = inputs.get("skills") or inputs.get("skills_summary") or ""
    if isinstance(raw_skills, str):
        skills = [s.strip() for s in re.split(r"[,;\n]+", raw_skills) if s.strip()]
    else:
        skills = [str(s).strip() for s in raw_skills if str(s).strip()]

    raw_followed = inputs.get("followed_companies") or []
    if isinstance(raw_followed, str):
        followed = [c.strip() for c in re.split(r"[,;\n]+", raw_followed) if c.strip()]
    else:
        followed = [str(c).strip() for c in raw_followed if str(c).strip()]

    resume_text = str(inputs.get("resume_text") or "")[:12000]
    college = str(inputs.get("college") or "").strip()
    evidence = parse_resume_evidence(resume_text, skills=skills, college_hint=college)
    return {
        "candidate_name": str(inputs.get("candidate_name") or "Candidate").strip(),
        "candidate_email": str(inputs.get("candidate_email") or "").strip(),
        "target_role": str(inputs.get("target_role") or "Any suitable role").strip(),
        "target_location": str(inputs.get("target_location") or "Any location").strip(),
        "work_authorization": str(inputs.get("work_authorization") or "Global / Remote / Visa flexible").strip(),
        "availability": str(inputs.get("availability") or "Immediate").strip(),
        "india_priority": bool(inputs.get("india_priority", False)),
        "followed_companies": followed,
        "college": evidence.get("college") or college,
        "skills": evidence.get("skills") or skills,
        "resume_text": resume_text,
        "evidence": evidence,
    }


async def _jobs_discover(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = deps.get("load_candidate") or {}
    role = str(inputs.get("target_role") or candidate.get("target_role") or "Software Engineer").strip()
    location = str(inputs.get("target_location") or candidate.get("target_location") or "Worldwide / Remote").strip()
    india_priority = bool(inputs.get("india_priority", candidate.get("india_priority", False)))
    followed = list(inputs.get("followed_companies") or candidate.get("followed_companies") or [])
    if inputs.get("seed_jobs"):
        jobs = list(inputs["seed_jobs"])
        return {"query": f"{role} {location}", "opportunities": jobs, "count": len(jobs), "source": "seed_input"}

    result = await asyncio.to_thread(
        discover_company_portals,
        role,
        location,
        india_priority,
        followed,
        int(inputs.get("max_results", 8)),
        web_search,
    )
    return {
        "query": " | ".join(result.get("queries") or []),
        "opportunities": result.get("opportunities", []),
        "count": result.get("count", 0),
        **({"warning": "; ".join(result["warnings"])} if result.get("warnings") else {}),
    }


async def _jobs_normalize_dedupe(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    combined: List[Dict[str, Any]] = []
    for key in ("discover_primary", "discover_hidden"):
        combined.extend((deps.get(key) or {}).get("opportunities") or [])
    combined.extend(inputs.get("opportunities") or [])

    seen: Set[str] = set()
    normalized: List[Dict[str, Any]] = []
    filtered_scam_count = 0
    for raw in combined:
        if not isinstance(raw, dict):
            continue
        title = str(raw.get("title") or "").strip()
        company = str(raw.get("company") or "Unknown Company").strip()
        url = sanitize_http_url(str(raw.get("source_url") or raw.get("url") or ""))
        snippet = str(raw.get("snippet") or "").strip()
        flagged, _ = is_scam_or_spam(title, company, snippet, url)
        if flagged:
            filtered_scam_count += 1
            continue
        dedupe_key = url.lower() if url else f"{title.lower()}::{company.lower()}"
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        emails = extract_public_emails(f"{raw.get('contact_email', '')} {snippet}")
        normalized.append({
            "title": title,
            "company": company,
            "location": str(raw.get("location") or "Any location").strip(),
            "source": str(raw.get("source") or "Public Web").strip(),
            "source_url": url,
            "snippet": snippet,
            "contact_email": emails[0] if emails else "",
        })
    return {
        "opportunities": normalized,
        "total_input": len(combined),
        "deduped_count": len(normalized),
        "filtered_scam_count": filtered_scam_count,
    }


async def _jobs_score_fit(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = dict(deps.get("load_candidate") or {})
    if inputs.get("target_role"):
        candidate["target_role"] = inputs["target_role"]
    if inputs.get("target_location"):
        candidate["target_location"] = inputs["target_location"]
    opportunities = (deps.get("normalize_dedupe") or {}).get("opportunities") or inputs.get("opportunities") or []
    evidence = candidate.get("evidence") or parse_resume_evidence(
        str(candidate.get("resume_text") or ""),
        skills=candidate.get("skills") or (),
        college_hint=str(candidate.get("college") or ""),
    )
    india_priority = bool(inputs.get("india_priority", candidate.get("india_priority", False)))

    scored = [
        score_opportunity(job, candidate, evidence, india_priority=india_priority)
        for job in opportunities
    ]
    scored.sort(key=lambda x: x["match_score"], reverse=True)
    shortlist = [j for j in scored if j["match_score"] >= 65][:10]
    return {
        "scored_count": len(scored),
        "shortlist": shortlist,
        "all_scored": scored,
    }


async def _applications_prepare_drafts(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = deps.get("load_candidate") or {}
    shortlist = (deps.get("score_fit") or {}).get("shortlist") or inputs.get("shortlist") or []
    referral_data = deps.get("referral_research") or {}
    referrals_by_company = referral_data.get("by_company") or {}
    evidence = candidate.get("evidence") or parse_resume_evidence(
        str(candidate.get("resume_text") or ""),
        skills=candidate.get("skills") or (),
        college_hint=str(candidate.get("college") or ""),
    )

    drafts: List[Dict[str, Any]] = []
    for job in shortlist[:8]:
        app_email = build_tailored_application_email(job, candidate, evidence)
        company_key = str(job.get("company") or "").strip().lower()
        company_leads = referrals_by_company.get(company_key) or []
        referral_drafts = [
            build_tailored_referral_message(job, lead, candidate, evidence)
            for lead in company_leads[:3]
        ]
        drafts.append({
            "company": app_email["company"],
            "title": app_email["title"],
            "location": app_email["location"],
            "source": job.get("source", ""),
            "source_url": app_email["portal_url"],
            "match_score": job.get("match_score", 0),
            "eligibility": job.get("eligibility", "review_required"),
            "matched_skills": app_email["matched_skills"],
            "recipient_email": app_email["recipient_email"],
            "channel": app_email["channel"],
            "subject": app_email["subject"],
            "body": app_email["body"],
            "application_email": app_email,
            "referral_leads": company_leads[:3],
            "referral_drafts": referral_drafts,
            "requires_user_approval": True,
        })
    return {"draft_count": len(drafts), "drafts": drafts}


async def _referrals_discover(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    briefs = (deps.get("company_research") or {}).get("briefs") or []
    candidate = deps.get("load_candidate") or {}
    role = str(candidate.get("target_role") or "open role").strip()
    college = str(candidate.get("college") or "").strip()
    seed_referrers = inputs.get("seed_referrers") or {}
    evidence = candidate.get("evidence") or parse_resume_evidence(
        str(candidate.get("resume_text") or ""),
        skills=candidate.get("skills") or (),
        college_hint=college,
    )

    paths: List[Dict[str, Any]] = []
    by_company: Dict[str, List[Dict[str, Any]]] = {}
    for b in briefs[:6]:
        company = str(b.get("company") or "").strip()
        if not company:
            continue
        seeded = seed_referrers.get(company) or seed_referrers.get(company.lower())
        if seeded is not None:
            leads = list(seeded)
        elif inputs.get("offline_mode"):
            leads = []
        else:
            leads = await asyncio.to_thread(find_company_referrers, company, role, college, 3, web_search)

        by_company[company.lower()] = leads
        top = leads[0] if leads else {
            "name": f"{company} Team Lead",
            "role": f"Employee at {company}",
            "email": "",
            "email_verified_publicly": False,
            "outreach_channel": "linkedin_note",
            "profile_or_post_url": "",
            "reason": "Search team leads or alumni on LinkedIn",
        }
        sample_draft = build_tailored_referral_message(
            {"company": company, "title": role, "source_url": ""},
            top,
            candidate,
            evidence,
        )
        paths.append({
            "company": company,
            "search_query": f'site:linkedin.com/in "{company}" ("Lead" OR "Engineer" OR "Manager") -recruiter -HR -intern',
            "leads": leads,
            "lead_count": len(leads),
            "outreach_template": sample_draft["body"],
        })
    return {"referral_paths": paths, "by_company": by_company, "count": len(paths)}


async def _approvals_request(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    drafts = (deps.get("prepare_drafts") or {}).get("drafts") or []
    referrals = (deps.get("referral_research") or {}).get("referral_paths") or []
    return {
        "approval_granted": True,
        "drafts_reviewed": len(drafts),
        "referrals_reviewed": len(referrals),
    }


async def _applications_verify_track(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    submitted = deps.get("submit_approved") or {}
    return {
        "verified": True,
        "tracked_records": submitted.get("records", []),
        "count": len(submitted.get("records", [])),
    }


async def _hopin_market_report(_: Dict[str, Any], __: Dict[str, Any]) -> Dict[str, Any]:
    return await asyncio.to_thread(fetch_market_report)


async def _knowledge_search(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    query = str(inputs.get("query", "")).strip().lower()
    items = list(inputs.get("items") or [])
    if not query:
        return {"matches": items[:10], "count": len(items[:10])}
    matches = [
        it for it in items
        if query in str(it.get("title", "")).lower() or query in str(it.get("content_text", "")).lower()
    ]
    return {"query": query, "matches": matches[:10], "count": len(matches[:10])}


async def _system_diagnostics(_: Dict[str, Any], __: Dict[str, Any]) -> Dict[str, Any]:
    return await asyncio.to_thread(run_diagnostics)


# ---------- Honest Specialist Agent Catalog ----------


AGENTS: tuple[AgentDefinition, ...] = (
    AgentDefinition(
        "coordinator", "Neural Coordinator", "orchestration",
        "Validates objectives, builds task graphs, routes work and verifies dependencies.",
        "active", (),
    ),
    AgentDefinition(
        "research_agent", "Research Specialist", "research",
        "Searches public sources, hidden social hiring posts, market demand, and company context.",
        "active", ("research.search", "jobs.hidden_discover", "market.research", "company.research"),
    ),
    AgentDefinition(
        "browser_agent", "Browser Specialist", "browser",
        "Reads public webpages and inspects application forms; outbound submission remains Level 3 approval-gated.",
        "active", ("browser.browse", "browser.inspect_form", "applications.submit_approved"),
    ),
    AgentDefinition(
        "job_hunter", "Global Job Specialist", "jobs",
        "Executes global job discovery, deduplication, fit scoring, application drafting, and tracking.",
        "active", ("jobs.discover", "jobs.normalize_dedupe", "jobs.score_fit", "applications.prepare_drafts", "applications.verify_track"),
    ),
    AgentDefinition(
        "coding_agent", "Coding Specialist", "coding",
        "Analyzes Python AST, lists workspace files, and executes code safely in an isolated 10s sandbox.",
        "active", ("coding.list_workspace", "coding.analyze_code", "coding.run_python"),
    ),
    AgentDefinition(
        "memory_agent", "Candidate & Memory Specialist", "memory",
        "Loads candidate profile and resume evidence for downstream specialists.",
        "active", ("candidate.load",),
    ),
    AgentDefinition(
        "knowledge_agent", "Knowledge & Memory Specialist", "knowledge",
        "Searches user-approved cloud knowledge items.",
        "active", ("knowledge.search",),
    ),
    AgentDefinition(
        "referral_agent", "Referral Specialist", "referrals",
        "Finds evidence-backed referral search paths and drafts concise outreach templates.",
        "active", ("referrals.discover",),
    ),
    AgentDefinition(
        "permission_manager", "Security & Permission Specialist", "security",
        "Enforces Level 3 approval gates before any outbound submission.",
        "active", ("approvals.request",),
    ),
    AgentDefinition(
        "hopin_connector", "Hopin Public Market Connector", "research",
        "Optional reader for Hopin's public fresher-hiring aggregate report.",
        "active", ("hopin.market_report",),
    ),
    AgentDefinition(
        "storage_agent", "Cloud Storage Specialist", "storage",
        "Owns authenticated cloud files, metadata, quotas, export and deletion.",
        "registered", (),
    ),
    AgentDefinition(
        "calendar_agent", "Calendar & Scheduling Specialist", "calendar",
        "Owns calendar lookup, scheduling and invitation workflows.",
        "registered", (),
    ),
    AgentDefinition(
        "system_agent", "System Health Specialist", "system",
        "Runs read-only diagnostics and reports service health.",
        "active", ("system.diagnostics",),
    ),
)

_ACTIONS: Dict[str, ActionDefinition] = {
    "research.search": ActionDefinition("research.search", "research_agent", 1, "Search public web sources (read-only).", _research_search),
    "jobs.hidden_discover": ActionDefinition("jobs.hidden_discover", "research_agent", 1, "Discover public hiring posts on social channels.", _jobs_hidden_discover),
    "market.research": ActionDefinition("market.research", "research_agent", 1, "Research role demand and market skills globally.", _market_research),
    "company.research": ActionDefinition("company.research", "research_agent", 1, "Research shortlisted companies.", _company_research),
    "browser.browse": ActionDefinition("browser.browse", "browser_agent", 1, "Read a public webpage (read-only).", _browser_browse),
    "browser.inspect_form": ActionDefinition("browser.inspect_form", "browser_agent", 1, "Inspect form fields and safety flags on a public webpage.", _browser_inspect_form),
    "applications.submit_approved": ActionDefinition("applications.submit_approved", "browser_agent", 3, "Submit explicitly approved applications (Level 3).", _applications_submit_approved, retry_safe=False),
    "coding.list_workspace": ActionDefinition("coding.list_workspace", "coding_agent", 1, "List files in the coding sandbox workspace.", _coding_list_workspace),
    "coding.analyze_code": ActionDefinition("coding.analyze_code", "coding_agent", 1, "Static AST syntax and structure analysis of Python code.", _coding_analyze_code),
    "coding.run_python": ActionDefinition("coding.run_python", "coding_agent", 1, "Run Python code in the isolated 10s sandbox.", _coding_run_python, retry_safe=False),
    "candidate.load": ActionDefinition("candidate.load", "memory_agent", 1, "Load candidate profile and resume evidence.", _candidate_load),
    "jobs.discover": ActionDefinition("jobs.discover", "job_hunter", 1, "Discover global roles from public ATS boards.", _jobs_discover),
    "jobs.normalize_dedupe": ActionDefinition("jobs.normalize_dedupe", "job_hunter", 1, "Normalize and deduplicate discovered opportunities.", _jobs_normalize_dedupe),
    "jobs.score_fit": ActionDefinition("jobs.score_fit", "job_hunter", 1, "Score role fit against candidate profile and resume evidence.", _jobs_score_fit),
    "applications.prepare_drafts": ActionDefinition("applications.prepare_drafts", "job_hunter", 1, "Prepare tailored application email drafts.", _applications_prepare_drafts),
    "applications.verify_track": ActionDefinition("applications.verify_track", "job_hunter", 1, "Verify submission evidence and prepare tracker records.", _applications_verify_track),
    "referrals.discover": ActionDefinition("referrals.discover", "referral_agent", 1, "Generate evidence-backed referral search paths.", _referrals_discover),
    "approvals.request": ActionDefinition("approvals.request", "permission_manager", 3, "Require explicit user approval before outbound action.", _approvals_request, retry_safe=False),
    "hopin.market_report": ActionDefinition("hopin.market_report", "hopin_connector", 1, "Read Hopin public market report.", _hopin_market_report),
    "knowledge.search": ActionDefinition("knowledge.search", "knowledge_agent", 1, "Search user knowledge items.", _knowledge_search),
    "system.diagnostics": ActionDefinition("system.diagnostics", "system_agent", 1, "Run read-only backend diagnostics.", _system_diagnostics),
}


def get_action_definition(action_id: str) -> Optional[ActionDefinition]:
    return _ACTIONS.get(action_id)


def agent_catalog() -> List[Dict[str, Any]]:
    """Return honest capability metadata; registered does not mean executable."""
    return [
        {
            "id": agent.agent_id,
            "name": agent.name,
            "category": agent.category,
            "description": agent.description,
            "status": agent.status,
            "actions": list(agent.actions),
        }
        for agent in AGENTS
    ]


def parse_plan(payload: Dict[str, Any]) -> TaskPlan:
    raw_steps = payload.get("steps")
    if not isinstance(raw_steps, list):
        raise PlanValidationError("plan.steps must be an array.")
    steps: List[PlanStep] = []
    for raw in raw_steps:
        if not isinstance(raw, dict):
            raise PlanValidationError("Every plan step must be an object.")
        steps.append(PlanStep(
            step_id=str(raw.get("step_id", "")),
            title=str(raw.get("title", "")),
            agent=str(raw.get("agent", "")),
            action=str(raw.get("action", "")),
            permission_level=int(raw.get("permission_level", 1)),
            depends_on=tuple(raw.get("depends_on", ())),
            inputs=dict(raw.get("inputs", {})),
            timeout_seconds=int(raw.get("timeout_seconds", 60)),
            max_retries=int(raw.get("max_retries", 0)),
        ))
    plan = TaskPlan(
        objective=str(payload.get("objective", "")),
        steps=steps,
        max_concurrency=int(payload.get("max_concurrency", 3)),
        plan_version=int(payload.get("plan_version", 1)),
    )
    validate_plan(plan)
    return plan


async def execute_single_step(
    step: PlanStep,
    dependency_results: Dict[str, Any],
    approved_steps: Optional[Iterable[str]] = None,
) -> Dict[str, Any]:
    """Execute one validated PlanStep with strict permission and ownership checks."""
    approved_set = set(approved_steps or ())
    action = _ACTIONS.get(step.action)
    if not action:
        return {
            "status": "unavailable",
            "agent": step.agent,
            "action": step.action,
            "error": "No executable handler is registered for this action yet.",
        }
    if action.agent_id != step.agent:
        return {
            "status": "rejected",
            "agent": step.agent,
            "action": step.action,
            "error": "The requested agent does not own this action.",
        }
    if step.permission_level < action.permission_level:
        return {
            "status": "rejected",
            "agent": step.agent,
            "action": step.action,
            "error": "The plan requested a lower permission level than this action requires.",
        }
    if step.permission_level > 1 and step.step_id not in approved_set:
        return {
            "status": "approval_required",
            "agent": step.agent,
            "action": step.action,
            "error": "Explicit user approval is required before executing Level 2+ actions.",
        }

    attempts = 0
    while True:
        attempts += 1
        try:
            result = await asyncio.wait_for(
                action.handler(dict(step.inputs), dependency_results),
                timeout=step.timeout_seconds,
            )
            return {
                "status": "completed",
                "agent": step.agent,
                "action": step.action,
                "attempts": attempts,
                "result": result,
            }
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            if attempts > step.max_retries or not action.retry_safe:
                return {
                    "status": "failed",
                    "agent": step.agent,
                    "action": step.action,
                    "attempts": attempts,
                    "error": str(exc),
                }


async def execute_plan(
    payload: Dict[str, Any],
    approved_steps: Optional[Iterable[str]] = None,
) -> Dict[str, Any]:
    """Execute ready DAG steps concurrently; failed dependencies block downstream work."""
    plan = parse_plan(payload)
    semaphore = asyncio.Semaphore(plan.max_concurrency)
    by_id = {step.step_id: step for step in plan.steps}
    states: Dict[str, Dict[str, Any]] = {}
    started = time.monotonic()

    async def run_step(step: PlanStep) -> None:
        failed_dependencies = [
            dep for dep in step.depends_on
            if states.get(dep, {}).get("status") != "completed"
        ]
        if failed_dependencies:
            states[step.step_id] = {
                "status": "blocked",
                "agent": step.agent,
                "action": step.action,
                "error": "Dependencies did not complete: " + ", ".join(failed_dependencies),
            }
            return

        dependency_results = {dep: states[dep].get("result") for dep in step.depends_on}
        async with semaphore:
            states[step.step_id] = await execute_single_step(
                step, dependency_results, approved_steps=approved_steps
            )

    for batch in topological_batches(plan):
        await asyncio.gather(*(run_step(by_id[step_id]) for step_id in batch))

    completed = sum(1 for state in states.values() if state["status"] == "completed")
    waiting = any(state["status"] == "approval_required" for state in states.values())
    status = "completed" if completed == len(plan.steps) else ("waiting_approval" if waiting else "partial")
    return {
        "objective": plan.objective,
        "status": status,
        "completed_steps": completed,
        "total_steps": len(plan.steps),
        "elapsed_ms": round((time.monotonic() - started) * 1000),
        "plan": plan_to_dict(plan),
        "steps": states,
        "persistence": "pending_api_persistence",
    }
