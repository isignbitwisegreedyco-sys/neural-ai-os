"""Real public discovery across official company portals, employee posts, and referral leads."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import html
import json
import re
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

from agents.browser_agent import web_search
from agents.resume_matcher import (
    build_tailored_application_email,
    build_tailored_referral_message,
    extract_public_emails,
    is_scam_or_spam,
    parse_resume_evidence,
    sanitize_http_url,
    score_opportunity,
)

_SAFE_SLUG_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def _format_freshness(raw_ts: Any) -> Tuple[str, float, str]:
    """Convert an ISO string or epoch timestamp into (freshness_label, epoch_seconds, iso_str)."""
    if raw_ts is None or raw_ts == "":
        return "Direct ATS", 0.0, ""
    dt: Optional[datetime] = None
    if isinstance(raw_ts, (int, float)):
        secs = float(raw_ts) / 1000.0 if float(raw_ts) > 1e12 else float(raw_ts)
        if secs > 0:
            dt = datetime.fromtimestamp(secs, tz=timezone.utc)
    elif isinstance(raw_ts, str):
        s = raw_ts.strip()
        if s.isdigit():
            val = float(s)
            secs = val / 1000.0 if val > 1e12 else val
            dt = datetime.fromtimestamp(secs, tz=timezone.utc)
        else:
            try:
                dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
            except ValueError:
                dt = None
    if not dt:
        return "Direct ATS", 0.0, ""

    now = datetime.now(timezone.utc)
    age_seconds = max(0.0, (now - dt).total_seconds())
    hours = int(age_seconds // 3600)
    days = int(age_seconds // 86400)
    if hours < 1:
        label = "Fresh · Just now"
    elif hours < 24:
        label = f"Fresh · {hours}h ago"
    elif days <= 7:
        label = f"Fresh · {days}d ago"
    elif days <= 30:
        label = f"Posted {days}d ago"
    else:
        label = f"Posted {max(1, days // 30)}mo ago"
    return label, dt.timestamp(), dt.isoformat()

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


def fetch_greenhouse_jobs(company_slug: str, role_filter: str = "", limit: int = 8, company_name: str = "") -> List[Dict[str, Any]]:
    """Fetch public job listings from Greenhouse's official board API, sorted newest first."""
    slug = (company_slug or "").strip()
    if not _SAFE_SLUG_RE.match(slug):
        return []
    url = f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4) as resp:
            if resp.status != 200:
                return []
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []

    label_company = (company_name or "").strip() or slug.replace("-", " ").title()
    results: List[Dict[str, Any]] = []
    for item in payload.get("jobs") or []:
        title = str(item.get("title") or "").strip()
        loc = str(((item.get("location") or {}).get("name")) or "Any location").strip()
        job_url = sanitize_http_url(str(item.get("absolute_url") or ""))
        unescaped = html.unescape(str(item.get("content") or ""))
        content = re.sub(r"<[^>]+>", " ", unescaped)
        snippet = html.unescape(re.sub(r"\s+", " ", content).strip())[:6000]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        fresh_label, posted_ts, posted_at = _format_freshness(
            item.get("updated_at") or item.get("first_published")
        )
        results.append({
            "title": title[:160],
            "company": label_company,
            "location": loc,
            "source": "Company Portal (Greenhouse)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
            "posted_at": posted_at,
            "posted_ts": posted_ts,
            "freshness_label": fresh_label,
        })
    results.sort(key=lambda r: r.get("posted_ts", 0.0), reverse=True)
    return results[:limit]


def fetch_lever_jobs(company_slug: str, role_filter: str = "", limit: int = 8, company_name: str = "") -> List[Dict[str, Any]]:
    """Fetch public job listings from Lever's official postings API, sorted newest first."""
    slug = (company_slug or "").strip()
    if not _SAFE_SLUG_RE.match(slug):
        return []
    url = f"https://api.lever.co/v0/postings/{slug}?mode=json"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4) as resp:
            if resp.status != 200:
                return []
            items = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []

    if not isinstance(items, list):
        return []

    label_company = (company_name or "").strip() or slug.replace("-", " ").title()
    results: List[Dict[str, Any]] = []
    for item in items:
        title = str(item.get("text") or "").strip()
        cats = item.get("categories") or {}
        loc = str(cats.get("location") or "Any location").strip()
        job_url = sanitize_http_url(str(item.get("hostedUrl") or ""))
        snippet = re.sub(r"\s+", " ", str(item.get("descriptionPlain") or "")).strip()[:6000]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        fresh_label, posted_ts, posted_at = _format_freshness(item.get("createdAt"))
        results.append({
            "title": title[:160],
            "company": label_company,
            "location": loc,
            "source": "Company Portal (Lever)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
            "posted_at": posted_at,
            "posted_ts": posted_ts,
            "freshness_label": fresh_label,
        })
    results.sort(key=lambda r: r.get("posted_ts", 0.0), reverse=True)
    return results[:limit]


def fetch_ashby_jobs(company_slug: str, role_filter: str = "", limit: int = 8, company_name: str = "") -> List[Dict[str, Any]]:
    """Fetch public job listings from Ashby's public posting API, sorted newest first."""
    slug = (company_slug or "").strip()
    if not _SAFE_SLUG_RE.match(slug):
        return []
    url = f"https://api.ashbyhq.com/posting-api/job-board/{slug}"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4) as resp:
            if resp.status != 200:
                return []
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []

    label_company = (company_name or "").strip() or slug.replace("-", " ").title()
    results: List[Dict[str, Any]] = []
    for item in payload.get("jobs") or []:
        title = str(item.get("title") or "").strip()
        loc = str(item.get("location") or "Any location").strip()
        job_url = sanitize_http_url(str(item.get("jobUrl") or item.get("applyUrl") or ""))
        raw_desc = str(item.get("descriptionPlain") or item.get("descriptionHtml") or "")
        desc = re.sub(r"<[^>]+>", " ", html.unescape(raw_desc))
        snippet = re.sub(r"\s+", " ", desc).strip()[:6000]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        fresh_label, posted_ts, posted_at = _format_freshness(item.get("publishedAt"))
        results.append({
            "title": title[:160],
            "company": label_company,
            "location": loc,
            "source": "Company Portal (Ashby)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
            "posted_at": posted_at,
            "posted_ts": posted_ts,
            "freshness_label": fresh_label,
        })
    results.sort(key=lambda r: r.get("posted_ts", 0.0), reverse=True)
    return results[:limit]


def fetch_remotive_jobs(role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]:
    """Fetch public remote job postings from Remotive's zero-key API, newest first."""
    qs = urllib.parse.urlencode({"limit": 40, **({"search": role_filter.strip()} if role_filter.strip() and role_filter.strip().lower() not in _GENERIC_ROLES else {})})
    url = f"https://remotive.com/api/remote-jobs?{qs}"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4) as resp:
            if resp.status != 200:
                return []
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []
    results: List[Dict[str, Any]] = []
    for item in payload.get("jobs") or []:
        title = str(item.get("title") or "").strip()
        company = str(item.get("company_name") or "Remote Company").strip()
        loc = str(item.get("candidate_required_location") or "Worldwide / Remote").strip()
        job_url = sanitize_http_url(str(item.get("url") or ""))
        desc = re.sub(r"<[^>]+>", " ", str(item.get("description") or ""))
        snippet = re.sub(r"\s+", " ", desc).strip()[:6000]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        fresh_label, posted_ts, posted_at = _format_freshness(item.get("publication_date"))
        results.append({
            "title": title[:160],
            "company": company[:80],
            "location": loc[:80],
            "source": "Public API (Remotive)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
            "posted_at": posted_at,
            "posted_ts": posted_ts,
            "freshness_label": fresh_label,
        })
    results.sort(key=lambda r: r.get("posted_ts", 0.0), reverse=True)
    return results[:limit]


def fetch_arbeitnow_jobs(role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]:
    """Fetch public tech/remote job postings from Arbeitnow's zero-key API, newest first."""
    url = "https://www.arbeitnow.com/api/job-board-api"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=4) as resp:
            if resp.status != 200:
                return []
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []
    results: List[Dict[str, Any]] = []
    for item in payload.get("data") or []:
        title = str(item.get("title") or "").strip()
        company = str(item.get("company_name") or "Hiring Company").strip()
        loc = str(item.get("location") or ("Remote" if item.get("remote") else "Global")).strip()
        job_url = sanitize_http_url(str(item.get("url") or ""))
        desc = re.sub(r"<[^>]+>", " ", str(item.get("description") or ""))
        snippet = re.sub(r"\s+", " ", desc).strip()[:6000]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        fresh_label, posted_ts, posted_at = _format_freshness(item.get("created_at"))
        results.append({
            "title": title[:160],
            "company": company[:80],
            "location": loc[:80],
            "source": "Public API (Arbeitnow)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
            "posted_at": posted_at,
            "posted_ts": posted_ts,
            "freshness_label": fresh_label,
        })
    results.sort(key=lambda r: r.get("posted_ts", 0.0), reverse=True)
    return results[:limit]


def fetch_jobicy_jobs(role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]:
    """Fetch public remote job postings from Jobicy's zero-key API, newest first."""
    url = "https://jobicy.com/api/v2/remote-jobs?count=40"
    req = urllib.request.Request(url, headers={"User-Agent": "NeuralAIOS/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            if resp.status != 200:
                return []
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return []
    results: List[Dict[str, Any]] = []
    for item in payload.get("jobs") or []:
        title = html.unescape(str(item.get("jobTitle") or "").strip())
        company = html.unescape(str(item.get("companyName") or "Remote Company").strip())
        loc = str(item.get("jobGeo") or "Worldwide / Remote").strip()
        job_url = sanitize_http_url(str(item.get("url") or ""))
        desc = re.sub(r"<[^>]+>", " ", str(item.get("jobDescription") or item.get("jobExcerpt") or ""))
        snippet = re.sub(r"\s+", " ", html.unescape(desc)).strip()[:6000]
        if not title or not _matches_role(f"{title} {snippet}", role_filter):
            continue
        fresh_label, posted_ts, posted_at = _format_freshness(item.get("pubDate"))
        results.append({
            "title": title[:160],
            "company": company[:80],
            "location": loc[:80],
            "source": "Public API (Jobicy)",
            "source_url": job_url,
            "snippet": snippet,
            "contact_email": (extract_public_emails(snippet) or [""])[0],
            "posted_at": posted_at,
            "posted_ts": posted_ts,
            "freshness_label": fresh_label,
        })
    results.sort(key=lambda r: r.get("posted_ts", 0.0), reverse=True)
    return results[:limit]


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


_DEFAULT_PUBLIC_BOARDS: Tuple[Dict[str, str], ...] = (
    {"company": "Groww", "provider": "greenhouse", "slug": "groww"},
    {"company": "Razorpay", "provider": "greenhouse", "slug": "razorpaysoftwareprivatelimited"},
    {"company": "Meesho", "provider": "lever", "slug": "meesho"},
    {"company": "CRED", "provider": "lever", "slug": "cred"},
    {"company": "MongoDB", "provider": "greenhouse", "slug": "mongodb"},
    {"company": "Rubrik", "provider": "greenhouse", "slug": "rubrik"},
    {"company": "Stripe", "provider": "greenhouse", "slug": "stripe"},
    {"company": "Notion", "provider": "ashby", "slug": "notion"},
)


def run_public_job_hunt(
    target_role: str = "Software Engineer",
    target_location: str = "India & Worldwide / Remote",
    india_priority: bool = True,
    candidate_name: str = "Candidate",
    candidate_email: str = "",
    skills: Sequence[str] = (),
    college: str = "",
    resume_text: str = "",
    work_authorization: str = "Open to India, remote, or visa-sponsored roles",
    availability: str = "Immediate",
    boards: Sequence[Dict[str, Any]] = (),
    include_public_apis: bool = True,
    include_referrers: bool = True,
    max_results: int = 8,
    seed_jobs: Sequence[Dict[str, Any]] = (),
) -> Dict[str, Any]:
    """Stateless live ATS + public feed discovery, freshness ranking, referrer pairing, and email prep."""
    role_clean = (target_role or "Software Engineer").strip()
    loc_clean = (target_location or "India & Worldwide / Remote").strip()
    evidence = parse_resume_evidence(resume_text, skills=skills, college_hint=college)
    candidate = {
        "candidate_name": candidate_name or "Candidate",
        "candidate_email": candidate_email,
        "target_role": role_clean,
        "target_location": loc_clean,
        "india_priority": india_priority,
        "skills": list(evidence.get("skills") or skills or []),
        "college": evidence.get("college") or college,
        "work_authorization": work_authorization,
        "availability": availability,
    }

    raw_jobs: List[Dict[str, Any]] = []
    sources_scanned: List[str] = []

    if seed_jobs:
        raw_jobs.extend(dict(j) for j in seed_jobs if isinstance(j, dict))
        sources_scanned.append("Provided Seed Roles")
    else:
        board_list = [b for b in (boards or _DEFAULT_PUBLIC_BOARDS) if _SAFE_SLUG_RE.match(str(b.get("slug") or ""))][:10]

        def _fetch_board(b: Dict[str, Any]) -> Tuple[str, List[Dict[str, Any]]]:
            prov = str(b.get("provider") or "greenhouse").lower()
            slug = str(b.get("slug") or "")
            comp = str(b.get("company") or slug)
            if prov == "lever":
                return f"{comp} (Lever)", fetch_lever_jobs(slug, role_filter=role_clean, limit=4, company_name=comp)
            if prov == "ashby":
                return f"{comp} (Ashby)", fetch_ashby_jobs(slug, role_filter=role_clean, limit=4, company_name=comp)
            return f"{comp} (Greenhouse)", fetch_greenhouse_jobs(slug, role_filter=role_clean, limit=4, company_name=comp)

        with ThreadPoolExecutor(max_workers=6) as pool:
            futs = [pool.submit(_fetch_board, b) for b in board_list]
            api_futs = []
            if include_public_apis:
                api_futs.append(("Remotive", pool.submit(fetch_remotive_jobs, role_clean, 6)))
                api_futs.append(("Arbeitnow", pool.submit(fetch_arbeitnow_jobs, role_clean, 6)))
                api_futs.append(("Jobicy", pool.submit(fetch_jobicy_jobs, role_clean, 6)))
            for f in futs:
                try:
                    label, found = f.result(timeout=6)
                    sources_scanned.append(label)
                    raw_jobs.extend(found)
                except Exception:
                    continue
            for label, f in api_futs:
                try:
                    found = f.result(timeout=6)
                    sources_scanned.append(label)
                    raw_jobs.extend(found)
                except Exception:
                    continue

    deduped: List[Dict[str, Any]] = []
    seen_urls = set()
    seen_pairs = set()
    for item in raw_jobs:
        title = str(item.get("title") or "").strip()
        company = str(item.get("company") or "Hiring Team").strip()
        snippet = str(item.get("snippet") or "").strip()
        url = sanitize_http_url(str(item.get("source_url") or ""))
        flagged, _ = is_scam_or_spam(title, company, snippet, url)
        if flagged:
            continue
        pair = (title.lower(), company.lower())
        if (url and url.lower() in seen_urls) or pair in seen_pairs:
            continue
        if url:
            seen_urls.add(url.lower())
        seen_pairs.add(pair)

        fresh_label, posted_ts, posted_at = (
            (item.get("freshness_label"), float(item.get("posted_ts") or 0.0), str(item.get("posted_at") or ""))
            if item.get("freshness_label") and item.get("posted_ts")
            else _format_freshness(item.get("posted_at"))
        )
        scored = score_opportunity(
            {
                **item,
                "source_url": url,
                "freshness_label": fresh_label,
                "posted_ts": posted_ts,
                "posted_at": posted_at,
            },
            candidate,
            evidence,
        )
        freshness_bonus = 6 if (posted_ts and "Fresh" in str(fresh_label)) else 0
        scored["_rank"] = (freshness_bonus + scored["match_score"], posted_ts)
        deduped.append(scored)

    deduped.sort(key=lambda j: j.get("_rank", (0, 0.0)), reverse=True)
    shortlisted = deduped[: max(1, min(int(max_results or 8), 15))]

    referrers_by_company: Dict[str, List[Dict[str, Any]]] = {}
    unique_companies = []
    for job in shortlisted:
        c = job["company"]
        if c not in unique_companies:
            unique_companies.append(c)

    if include_referrers and unique_companies:
        with ThreadPoolExecutor(max_workers=4) as pool:
            ref_futs = {
                comp: pool.submit(find_company_referrers, comp, role_clean, candidate.get("college") or "", 3)
                for comp in unique_companies[:5]
            }
            for comp, fut in ref_futs.items():
                try:
                    referrers_by_company[comp] = fut.result(timeout=5)
                except Exception:
                    referrers_by_company[comp] = []

    prepared_jobs: List[Dict[str, Any]] = []
    for job in shortlisted:
        job.pop("_rank", None)
        comp = job["company"]
        leads = list(referrers_by_company.get(comp) or [])
        if not leads:
            alumni_part = f' "{candidate["college"]}"' if candidate.get("college") else ""
            search_q = f'site:linkedin.com/in "{comp}"{alumni_part} ("{job["title"]}" OR "Engineering Manager" OR "Team Lead") -recruiter -HR'
            leads = [
                {
                    "company": comp,
                    "name": f"{comp} Insider / Hiring Lead",
                    "role": f"Employee at {comp}",
                    "email": "",
                    "email_verified_publicly": False,
                    "outreach_channel": "linkedin_note",
                    "profile_or_post_url": "https://www.linkedin.com/search/results/people/?keywords=" + urllib.parse.quote(f"{comp} {job['title']}"),
                    "reason": "Direct team/referral outreach",
                    "linkedin_query": search_q,
                }
            ]
        ref_drafts = [build_tailored_referral_message(job, lead, candidate, evidence) for lead in leads]
        app_email = build_tailored_application_email(job, candidate, evidence)
        seed_id = hashlib.sha1(f"{job.get('source_url','')}|{comp}|{job['title']}".encode("utf-8")).hexdigest()[:12]
        prepared_jobs.append(
            {
                "id": f"hunt-{seed_id}",
                "title": job["title"],
                "company": comp,
                "location": job.get("location") or loc_clean,
                "source": job.get("source") or "Direct ATS",
                "source_url": job.get("source_url") or "",
                "contact_email": job.get("contact_email") or "",
                "status": "ready_to_send",
                "match_score": job["match_score"],
                "eligibility": job["eligibility"],
                "matched_skills": job["matched_skills"],
                "freshness_label": job.get("freshness_label") or "Direct ATS",
                "posted_at": job.get("posted_at") or "",
                "posted_ts": job.get("posted_ts") or 0,
                "notes": " · ".join(job.get("reasons") or []) + (f" | {job['snippet'][:220]}" if job.get("snippet") else ""),
                "details": {
                    "source": job.get("source") or "Direct ATS",
                    "freshness_label": job.get("freshness_label") or "Direct ATS",
                    "posted_at": job.get("posted_at") or "",
                    "posted_ts": job.get("posted_ts") or 0,
                    "matched_skills": job["matched_skills"],
                    "jd_snippet": str(job.get("snippet") or "")[:6000],
                    "application_email": app_email,
                    "referral_leads": leads,
                    "referral_draft": ref_drafts[0] if ref_drafts else None,
                    "referral_drafts": ref_drafts,
                },
            }
        )

    return {
        "jobs": prepared_jobs,
        "total_discovered": len(deduped),
        "sources_scanned": sources_scanned,
        "evidence": evidence,
    }
