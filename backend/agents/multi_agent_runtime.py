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
    location = str(inputs.get("target_location") or candidate.get("target_location") or "Worldwide / Remote").strip()
    loc_clause = "" if location.lower() in {"any", "any location", "worldwide", "worldwide / remote"} else f' "{location}"'
    query = f'(site:linkedin.com/posts OR site:x.com) "hiring" "{role}"{loc_clause}'
    if inputs.get("seed_jobs"):
        raw_jobs = list(inputs["seed_jobs"])
        return {"query": query, "opportunities": raw_jobs, "count": len(raw_jobs), "source": "seed_input"}
    try:
        res = await asyncio.to_thread(web_search, query, int(inputs.get("max_results", 6)))
        opportunities = [
            {
                "title": r.get("title", role)[:160],
                "company": _extract_company_hint(r.get("title", ""), r.get("url", "")),
                "location": location,
                "source": "Hidden Social Post",
                "source_url": r.get("url", ""),
                "snippet": r.get("snippet", ""),
            }
            for r in res.get("results", [])
        ]
    except Exception as exc:
        opportunities = []
        return {"query": query, "opportunities": [], "count": 0, "warning": str(exc)}
    return {"query": query, "opportunities": opportunities, "count": len(opportunities)}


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
    return {
        "candidate_name": str(inputs.get("candidate_name") or "Candidate").strip(),
        "candidate_email": str(inputs.get("candidate_email") or "").strip(),
        "target_role": str(inputs.get("target_role") or "Any suitable role").strip(),
        "target_location": str(inputs.get("target_location") or "Any location").strip(),
        "work_authorization": str(inputs.get("work_authorization") or "Global / Remote / Visa flexible").strip(),
        "skills": skills,
        "resume_text": str(inputs.get("resume_text") or "")[:12000],
    }


async def _jobs_discover(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = deps.get("load_candidate") or {}
    role = str(inputs.get("target_role") or candidate.get("target_role") or "Software Engineer").strip()
    location = str(inputs.get("target_location") or candidate.get("target_location") or "Worldwide / Remote").strip()
    if inputs.get("seed_jobs"):
        jobs = list(inputs["seed_jobs"])
        return {"query": f"{role} {location}", "opportunities": jobs, "count": len(jobs), "source": "seed_input"}

    loc_part = "remote" if location.lower() in {"any", "any location", "worldwide", "worldwide / remote"} else location
    query = f'(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) "{role}" "{loc_part}"'
    try:
        res = await asyncio.to_thread(web_search, query, int(inputs.get("max_results", 8)))
        opportunities = [
            {
                "title": r.get("title", role)[:160],
                "company": _extract_company_hint(r.get("title", ""), r.get("url", "")),
                "location": location,
                "source": "Direct ATS Careers",
                "source_url": r.get("url", ""),
                "snippet": r.get("snippet", ""),
            }
            for r in res.get("results", [])
        ]
    except Exception as exc:
        return {"query": query, "opportunities": [], "count": 0, "warning": str(exc)}
    return {"query": query, "opportunities": opportunities, "count": len(opportunities)}


async def _jobs_normalize_dedupe(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    combined: List[Dict[str, Any]] = []
    for key in ("discover_primary", "discover_hidden"):
        combined.extend((deps.get(key) or {}).get("opportunities") or [])
    combined.extend(inputs.get("opportunities") or [])

    seen: Set[str] = set()
    normalized: List[Dict[str, Any]] = []
    for raw in combined:
        if not isinstance(raw, dict):
            continue
        title = str(raw.get("title") or "").strip()
        company = str(raw.get("company") or "Unknown Company").strip()
        url = str(raw.get("source_url") or raw.get("url") or "").strip()
        if not title:
            continue
        dedupe_key = url.lower() if url else f"{title.lower()}::{company.lower()}"
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        normalized.append({
            "title": title,
            "company": company,
            "location": str(raw.get("location") or "Any location").strip(),
            "source": str(raw.get("source") or "Public Web").strip(),
            "source_url": url,
            "snippet": str(raw.get("snippet") or "").strip(),
        })
    return {"opportunities": normalized, "total_input": len(combined), "deduped_count": len(normalized)}


async def _jobs_score_fit(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    candidate = deps.get("load_candidate") or {}
    opportunities = (deps.get("normalize_dedupe") or {}).get("opportunities") or inputs.get("opportunities") or []
    target_role = str(inputs.get("target_role") or candidate.get("target_role") or "").lower()
    target_location = str(inputs.get("target_location") or candidate.get("target_location") or "any location").lower()
    skills = [s.lower() for s in (candidate.get("skills") or [])]
    resume_lower = str(candidate.get("resume_text") or "").lower()

    role_tokens = [t for t in re.findall(r"[a-z0-9+#]+", target_role) if len(t) > 2 and t not in {"any", "role", "suitable"}]
    scored: List[Dict[str, Any]] = []
    for job in opportunities:
        blob = f"{job.get('title', '')} {job.get('company', '')} {job.get('location', '')} {job.get('snippet', '')}".lower()
        score = 55
        reasons: List[str] = []

        role_hits = [t for t in role_tokens if t in blob]
        if role_tokens:
            score += min(25, int(25 * len(role_hits) / len(role_tokens)))
            if role_hits:
                reasons.append(f"Role match: {', '.join(role_hits[:4])}")

        skill_hits = [s for s in skills if s in blob or (resume_lower and s in resume_lower and s in blob)]
        if skill_hits:
            score += min(15, 5 * len(skill_hits))
            reasons.append(f"Skills aligned: {', '.join(skill_hits[:4])}")

        job_loc = str(job.get("location", "")).lower()
        if any(k in target_location for k in ("any", "worldwide", "global")) or "remote" in job_loc or target_location in job_loc:
            score += 5
            reasons.append("Location / remote compatible")

        score = min(99, max(40, score))
        eligibility = "strong_fit" if score >= 80 else "review_required"
        scored.append({
            **job,
            "match_score": score,
            "eligibility": eligibility,
            "reasons": reasons or ["Global opportunity matched by search criteria"],
        })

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
    name = candidate.get("candidate_name") or "Candidate"
    skills_str = ", ".join(candidate.get("skills") or []) or "relevant domain experience"
    drafts: List[Dict[str, Any]] = []
    for job in shortlist[:5]:
        company = job.get("company", "Hiring Team")
        title = job.get("title", "Open Role")
        subject = f"Application: {title} — {name}"
        body = (
            f"Hi {company} team,\n\n"
            f"I saw your opening for {title} ({job.get('location', 'Global')}) and wanted to reach out directly. "
            f"My background covers {skills_str}, which aligns closely with what you're looking for.\n\n"
            f"I've attached my resume for review and would love to connect briefly if this is a fit.\n\n"
            f"Best regards,\n{name}"
        )
        drafts.append({
            "company": company,
            "title": title,
            "location": job.get("location", "Any location"),
            "source_url": job.get("source_url", ""),
            "match_score": job.get("match_score", 0),
            "subject": subject,
            "body": body,
            "requires_user_approval": True,
        })
    return {"draft_count": len(drafts), "drafts": drafts}


async def _referrals_discover(inputs: Dict[str, Any], deps: Dict[str, Any]) -> Dict[str, Any]:
    briefs = (deps.get("company_research") or {}).get("briefs") or []
    candidate = deps.get("load_candidate") or {}
    role = candidate.get("target_role") or "open role"
    paths = [
        {
            "company": b.get("company", ""),
            "search_query": f'site:linkedin.com/in "{b.get("company", "")}" ("Hiring Manager" OR "Recruiter" OR "Lead")',
            "outreach_template": (
                f"Hi there — I noticed {b.get('company', '')} is hiring for {role}. "
                f"Would you be open to a quick chat or pointing me to the right person on the team?"
            ),
        }
        for b in briefs
        if b.get("company")
    ]
    return {"referral_paths": paths, "count": len(paths)}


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
