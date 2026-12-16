"""Real public discovery across official company portals, employee posts, and referral leads."""
from __future__ import annotations

import json
import re
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Sequence

from agents.browser_agent import web_search
from agents.resume_matcher import extract_public_emails, is_scam_or_spam, sanitize_http_url

_ATS_HOST_CLAUSE = (
    "(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com "
    "OR site:myworkdayjobs.com OR site:smartrecruiters.com OR site:zohorecruit.com OR site:darwinbox.in)"
)
_INDIA_BOARD_CLAUSE = "(site:naukri.com OR site:internshala.com OR site:wellfound.com OR site:indeed.co.in)"
_GENERIC_ROLES = {"", "any", "any role", "any suitable role", "all"}


def _is_broad_location(raw_location: str) -> bool:
    loc = (raw_location or "").strip().lower()
    return (not loc) or any(tok in loc for tok in ("any", "worldwide", "global", "anywhere"))

_EXCLUDED_REFERRER_RE = re.compile(
    r"\b(hr|human\s+resources|talent\s+acquisition|recruiter|recruiting|sourcer|intern|internship|trainee)\b",
    re.IGNORECASE,
)


def _slug_variants(company: str) -> List[str]:
    clean = company.strip().lower()
    if not clean:
        return []
    compact = re.sub(r"[^a-z0-9]", "", clean)
    hyphen = re.sub(r"[^a-z0-9]+", "-", clean).strip("-")
    variants: List[str] = []
    for slug in (compact, hyphen):
        if slug and slug not in variants:
            variants.append(slug)
    return variants


def _matches_role(text: str, role_filter: str) -> bool:
    rf = (role_filter or "").strip().lower()
    if rf in _GENERIC_ROLES:
        return True
    tokens = [t for t in re.findall(r"[a-z0-9+#]+", rf) if len(t) > 2]
    if not tokens:
        return True
    text_l = text.lower()
    return any(t in text_l for t in tokens)


def _extract_company_from_result(title: str, url: str) -> str:
    m = re.search(r"\bat\s+([A-Za-z0-9 &._-]{2,45})", title, re.IGNORECASE)
    if m:
        return re.split(r"\s+[-|·:]\s+", m.group(1))[0].strip(" -|·:")
    ats_match = re.search(
        r"https?://(?:boards\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com)/([^/?#]+)",
        url or "",
        re.IGNORECASE,
    )
    if ats_match:
        return ats_match.group(1).replace("-", " ").title()
    host_match = re.search(r"https?://(?:www\.)?([^/]+)", url or "")
    if host_match:
        host = host_match.group(1).split(".")[0]
        if host.lower() not in {"linkedin", "x", "twitter", "google", "boards", "jobs", "naukri", "internshala", "indeed"}:
            return host.capitalize()
    return "Hiring Company"


def fetch_greenhouse_jobs(company_slug: str, role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]:
    """Fetch public job listings from Greenhouse's official board API."""
    url = f"https://boards-api.greenhouse.io/v1/boards/{company_slug}/jobs?content=true"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            if resp.status != 200:
                return []
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []

    results: List[Dict[str, Any]] = []
    for item in payload.get("jobs") or []:
        title = str(item.get("title") or "").strip()
        loc = str(((item.get("location") or {}).get("name")) or "Any location").strip()
        job_url = str(item.get("absolute_url") or "").strip()
        content = re.sub(r"<[^>]+>", " ", str(item.get("content") or ""))
        snippet = re.sub(r"\s+", " ", content).strip()[:360]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        results.append({
            "title": title[:160],
            "company": company_slug.replace("-", " ").title(),
            "location": loc,
            "source": "Followed Company Portal (Greenhouse)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
        })
        if len(results) >= limit:
            break
    return results


def fetch_lever_jobs(company_slug: str, role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]:
    """Fetch public job listings from Lever's official postings API."""
    url = f"https://api.lever.co/v0/postings/{company_slug}?mode=json"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            if resp.status != 200:
                return []
            items = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []

    if not isinstance(items, list):
        return []

    results: List[Dict[str, Any]] = []
    for item in items:
        title = str(item.get("text") or "").strip()
        cats = item.get("categories") or {}
        loc = str(cats.get("location") or "Any location").strip()
        job_url = str(item.get("hostedUrl") or "").strip()
        snippet = re.sub(r"\s+", " ", str(item.get("descriptionPlain") or "")).strip()[:360]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        results.append({
            "title": title[:160],
            "company": company_slug.replace("-", " ").title(),
            "location": loc,
            "source": "Followed Company Portal (Lever)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
        })
        if len(results) >= limit:
            break
    return results


def _default_ats_fetcher(slug: str, role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]:
    found = fetch_greenhouse_jobs(slug, role_filter=role_filter, limit=limit)
    if found:
        return found
    return fetch_lever_jobs(slug, role_filter=role_filter, limit=limit)


def _normalize_search_results(
    raw_results: List[Dict[str, Any]],
    default_location: str,
    source_label: str,
) -> List[Dict[str, Any]]:
    opportunities: List[Dict[str, Any]] = []
    for r in raw_results:
        title = str(r.get("title") or "").strip()
        url = sanitize_http_url(str(r.get("url") or ""))
        snippet = str(r.get("snippet") or "").strip()
        company = _extract_company_from_result(title, url)
        flagged, _ = is_scam_or_spam(title, company, snippet, url)
        if flagged:
            continue
        emails = extract_public_emails(f"{title} {snippet}")
        opportunities.append({
            "title": title[:160],
            "company": company,
            "location": default_location,
            "source": source_label,
            "source_url": url,
            "snippet": snippet,
            "contact_email": emails[0] if emails else "",
        })
    return opportunities


def discover_company_portals(
    target_role: str,
    target_location: str,
    india_priority: bool = True,
    followed_companies: Sequence[str] = (),
    max_results: int = 8,
    search_fn: Optional[Callable[[str, int], Dict[str, Any]]] = None,
    ats_fetcher: Optional[Callable[[str, str, int], List[Dict[str, Any]]]] = None,
) -> Dict[str, Any]:
    """Search official company portals, followed companies, India boards, and global ATS postings."""
    search = search_fn or web_search
    fetch_ats = ats_fetcher or _default_ats_fetcher
    role_clean = (target_role or "Software Engineer").strip()
    role_clause = (
        '("Software Engineer" OR "Product Analyst" OR "Associate Consultant" OR "Developer")'
        if role_clean.lower() in _GENERIC_ROLES
        else f'"{role_clean}"'
    )
    loc_clean = (target_location or "India & Remote").strip()

    opportunities: List[Dict[str, Any]] = []
    queries: List[str] = []

    for company in list(followed_companies or ())[:6]:
        comp_name = str(company).strip()
        if not comp_name:
            continue
        for slug in _slug_variants(comp_name):
            try:
                ats_jobs = fetch_ats(slug, role_clean, 4)
            except Exception:
                ats_jobs = []
            if ats_jobs:
                for item in ats_jobs:
                    item.setdefault("company", comp_name)
                    if not item.get("company") or item["company"].lower() == slug:
                        item["company"] = comp_name
                    opportunities.append(item)
                break

    if india_priority:
        q_india_ats = f'{_ATS_HOST_CLAUSE} {role_clause} ("India" OR "Bengaluru" OR "Hyderabad" OR "Pune" OR "Mumbai" OR "Delhi" OR "Remote")'
        q_india_boards = f'{_INDIA_BOARD_CLAUSE} {role_clause} ("India" OR "Bengaluru" OR "Remote")'
        queries.extend([q_india_ats, q_india_boards])

    loc_clause = '"Remote"' if _is_broad_location(loc_clean) else f'("{loc_clean}" OR "Remote")'
    q_global_ats = f'{_ATS_HOST_CLAUSE} {role_clause} {loc_clause}'
    queries.append(q_global_ats)

    if followed_companies:
        comp_clause = " OR ".join(f'"{str(c).strip()}"' for c in followed_companies[:4] if str(c).strip())
        if comp_clause:
            queries.append(f"({comp_clause}) careers {role_clause}")

    warnings: List[str] = []
    seen_urls = {o.get("source_url", "").lower() for o in opportunities if o.get("source_url")}
    for idx, q in enumerate(queries):
        try:
            res = search(q, max(3, min(max_results, 6)))
        except Exception as exc:
            warnings.append(str(exc))
            continue
        label = (
            "Listed India Board"
            if "naukri.com" in q
            else ("Official Company Portal" if idx == 0 or "boards.greenhouse" in q else "Global Career Portal")
        )
        loc_default = "India / Remote" if ("India" in q or "Bengaluru" in q) else loc_clean
        for item in _normalize_search_results(res.get("results") or [], loc_default, label):
            u = item.get("source_url", "").lower()
            if u and u in seen_urls:
                continue
            if u:
                seen_urls.add(u)
            opportunities.append(item)
            if len(opportunities) >= max_results * 2:
                break

    return {
        "queries": queries,
        "opportunities": opportunities[: max_results * 2],
        "count": len(opportunities[: max_results * 2]),
        **({"warnings": warnings} if warnings else {}),
    }


def discover_employee_posts(
    target_role: str,
    target_location: str,
    india_priority: bool = True,
    followed_companies: Sequence[str] = (),
    max_results: int = 8,
    search_fn: Optional[Callable[[str, int], Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Find public hiring posts from employees, hiring managers, and founders on LinkedIn and X."""
    search = search_fn or web_search
    role_clean = (target_role or "Software Engineer").strip()
    role_clause = (
        '("Software Engineer" OR "Product Analyst" OR "Consultant" OR "Developer")'
        if role_clean.lower() in _GENERIC_ROLES
        else f'"{role_clean}"'
    )
    loc_clean = (target_location or "India").strip()

    queries: List[str] = []
    if india_priority:
        queries.append(
            f'(site:linkedin.com/posts OR site:x.com) ("we\'re hiring" OR "hiring" OR "DM me" OR "send your resume") '
            f'{role_clause} ("India" OR "Bengaluru" OR "Bangalore" OR "Hyderabad" OR "Pune" OR "Remote")'
        )
    if followed_companies:
        comp_clause = " OR ".join(f'"{str(c).strip()}"' for c in followed_companies[:4] if str(c).strip())
        if comp_clause:
            queries.append(
                f'(site:linkedin.com/posts OR site:x.com) ({comp_clause}) ("hiring" OR "send your resume" OR "DM") {role_clause}'
            )
    if not queries or ("india" not in loc_clean.lower() and not _is_broad_location(loc_clean)):
        loc_part = '"Remote"' if _is_broad_location(loc_clean) else f'"{loc_clean}"'
        queries.append(
            f'(site:linkedin.com/posts OR site:x.com) ("we\'re hiring" OR "hiring" OR "email your resume") {role_clause} {loc_part}'
        )

    opportunities: List[Dict[str, Any]] = []
    seen_urls = set()
    warnings: List[str] = []
    loc_label = "India / Remote" if (india_priority and _is_broad_location(loc_clean)) else loc_clean

    for q in queries:
        try:
            res = search(q, max(3, min(max_results, 6)))
        except Exception as exc:
            warnings.append(str(exc))
            continue
        for item in _normalize_search_results(res.get("results") or [], loc_label, "Employee Post"):
            u = item.get("source_url", "").lower()
            if u and u in seen_urls:
                continue
            if u:
                seen_urls.add(u)
            opportunities.append(item)

    return {
        "queries": queries,
        "opportunities": opportunities[:max_results],
        "count": len(opportunities[:max_results]),
        **({"warnings": warnings} if warnings else {}),
    }


def _clean_person_name(raw_title: str) -> str:
    head = raw_title.split("|")[0].split(" on LinkedIn")[0].split(" - ")[0].strip()
    return head[:80] or "Team Member"


def find_company_referrers(
    company: str,
    target_role: str = "",
    college: str = "",
    max_results: int = 4,
    search_fn: Optional[Callable[[str, int], Dict[str, Any]]] = None,
) -> List[Dict[str, Any]]:
    """Find potential referrers at a company, excluding HR/recruiters/interns and never inventing emails."""
    comp = (company or "").strip()
    if not comp:
        return []
    search = search_fn or web_search
    role_hint = (target_role or "open roles").strip()

    buckets: List[tuple[int, str, str]] = [
        (
            1,
            "Posted referral offer",
            f'(site:linkedin.com/posts OR site:x.com) "{comp}" ("happy to refer" OR "can refer" OR "DM for referral" OR "#referral")',
        ),
    ]
    if (college or "").strip():
        buckets.append(
            (
                2,
                f"Alumni match ({college.strip()})",
                f'site:linkedin.com/in "{comp}" "{college.strip()}"',
            )
        )
    buckets.append(
        (
            3,
            "Team hiring lead / peer",
            f'site:linkedin.com/in "{comp}" ("{role_hint}" OR "Manager" OR "Lead" OR "Engineer" OR "Consultant") -recruiter -HR -intern',
        )
    )

    leads: List[Dict[str, Any]] = []
    seen = set()
    for priority, default_reason, query in buckets:
        try:
            res = search(query, 4)
        except Exception:
            continue
        for r in res.get("results") or []:
            title = str(r.get("title") or "").strip()
            snippet = str(r.get("snippet") or "").strip()
            url = sanitize_http_url(str(r.get("url") or ""))
            combined = f"{title} {snippet}"
            if _EXCLUDED_REFERRER_RE.search(combined):
                continue
            name = _clean_person_name(title)
            dedupe_key = url.lower() or name.lower()
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)
            emails = extract_public_emails(combined)
            email = emails[0] if emails else ""
            leads.append({
                "company": comp,
                "name": name,
                "role": snippet[:120] if snippet else f"Employee at {comp}",
                "email": email,
                "email_verified_publicly": bool(email),
                "outreach_channel": "email" if email else "linkedin_note",
                "profile_or_post_url": url,
                "reason": default_reason,
                "priority": priority,
            })

    leads.sort(key=lambda item: (item["priority"], not item["email_verified_publicly"]))
    return leads[:max_results]
