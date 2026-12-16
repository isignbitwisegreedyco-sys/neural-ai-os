# India-Priority Hopin-Style Job & Referral Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an India-priority (global-capable) automated job discovery, official company-portal & employee-post scraper, resume-grounded referral finder, and pre-written `Ready to send` application/referral email workflow inside Neural AI OS, fully wired into both the FastAPI/Supabase/SQLite backend and the React workspace UI.

**Architecture:** Extract pure resume evidence matching, scam filtering, and email/referral drafting into `backend/agents/resume_matcher.py`; official ATS/career portal, employee post, and referral-lead discovery into `backend/agents/discovery_sources.py`; and Level-3 gated email dispatch (Gmail API OAuth / SMTP / Gmail Compose URL) into `backend/agents/email_sender.py`. Wire these cleanly into `task_planner.py`, `multi_agent_runtime.py`, and `main.py`, and surface them alongside durable runs, errors, and memories in `App.jsx`, `WorkspaceApp.jsx`, and a dedicated `JobHunterWorkspace.jsx`.

**Tech Stack:** Python 3.9, FastAPI, Pydantic, unittest, React 19, Vite, Tailwind CSS v4, Lucide Icons, Supabase Auth/Postgres.

**Spec:** Derived directly from `docs/PRODUCT_VISION.md`, `docs/ARCHITECTURE.md`, `docs/PERMISSIONS.md`, and user requirements modeled on `hopinjobs.com` (Turn 23–25).

## Global Constraints

- Zero-cost core policy: no paid job, contact-enrichment, or LLM APIs required; rely on public ATS APIs, DuckDuckGo search, public webpages, user-uploaded resume, and optional free Gmail OAuth/SMTP/Compose.
- Never invent candidate qualifications, experience, or fake employee email addresses; extract only publicly posted emails and otherwise produce LinkedIn outreach notes.
- Never bypass CAPTCHA, MFA, paywalls, or job-portal login walls (no automated LinkedIn/Naukri logins).
- Preserve `build_job_search_plan()` default global behavior (`target_role="Any suitable role"`, `target_location="Any location"`, `geography_scope="global"`) so existing architectural tests remain valid, while defaulting user-facing UI/profile execution to `india_priority=True` with global/worldwide reach enabled.
- Every outbound email/submission (Level 3) requires explicit confirmation before sending; no silent demo-data fallbacks when backend fails.
- Python 3.9 compatibility (`Optional[...]`, `from __future__ import annotations`).

## Review Focus

- Empty or scanned/unparseable resume: must still score safely using profile `skills_summary` without crashing or inventing highlights.
- Malformed or scammy job listings (e.g. "Pay registration fee", missing title, duplicate URLs): must be rejected/deduplicated cleanly before drafting.
- Referral search returns HR/recruiters/interns or zero public emails: HR/recruiter/intern results must be filtered out/deprioritized, and missing emails must never fabricate `@company.com` addresses—always return `outreach_channel="linkedin_note"` cleanly.
- Ready-to-send dispatch without `confirm_level3=True` or without Gmail/SMTP credentials: unconfirmed calls must fail closed with HTTP 403; missing credentials must return an honest `compose_fallback` / configuration error rather than falsely claiming `sent`.
- Cloud-signed-in user (`UUID` job IDs in Supabase) clicking `Auto apply`, `Referral`, or `Ready to send`: must work seamlessly without failing SQLite `int` path validation.

---

### Task 1: Resume Evidence Matcher, Scam Filter & Pre-Written Email/Referral Drafter

**Files:**
- Create: `backend/agents/resume_matcher.py`
- Test: `backend/tests/test_resume_matcher.py`

**Interfaces:**
- Produces:
  - `parse_resume_evidence(resume_text: str, skills: Sequence[str] = (), college_hint: str = "") -> Dict[str, Any]`
  - `is_scam_or_spam(title: str, company: str, snippet: str, url: str = "") -> Tuple[bool, str]`
  - `extract_public_emails(text: str) -> List[str]`
  - `score_opportunity(job: Dict[str, Any], candidate: Dict[str, Any], evidence: Dict[str, Any], india_priority: bool = True) -> Dict[str, Any]`
  - `build_tailored_application_email(job: Dict[str, Any], candidate: Dict[str, Any], evidence: Dict[str, Any]) -> Dict[str, Any]`
  - `build_tailored_referral_message(job: Dict[str, Any], referrer: Dict[str, Any], candidate: Dict[str, Any], evidence: Dict[str, Any]) -> Dict[str, Any]`

- [ ] **Step 1: Write failing tests in `backend/tests/test_resume_matcher.py`**
  Cover resume evidence extraction (skills, factual highlights, college detection), scam detection, public email extraction (ignoring noreply/example), India-priority + global scoring separating `match_score` from `eligibility`, and tailored apply + referral email generation grounded strictly in resume facts.
- [ ] **Step 2: Run test to verify it fails**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_resume_matcher.py -v`
  Expected: FAIL with `ModuleNotFoundError: No module named 'agents.resume_matcher'`
- [ ] **Step 3: Implement `backend/agents/resume_matcher.py`**
- [ ] **Step 4: Run tests to verify pass**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_resume_matcher.py -v`
  Expected: PASS (all tests green)

---

### Task 2: Official Portal, Employee Post & Automated Referral Finder

**Files:**
- Create: `backend/agents/discovery_sources.py`
- Test: `backend/tests/test_discovery_sources.py`

**Interfaces:**
- Consumes: `extract_public_emails`, `is_scam_or_spam` from `agents.resume_matcher`; `web_search` from `agents.browser_agent`
- Produces:
  - `fetch_greenhouse_jobs(company_slug: str, role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]`
  - `fetch_lever_jobs(company_slug: str, role_filter: str = "", limit: int = 8) -> List[Dict[str, Any]]`
  - `discover_company_portals(target_role: str, target_location: str, india_priority: bool = True, followed_companies: Sequence[str] = (), max_results: int = 8, search_fn: Optional[Callable] = None, ats_fetcher: Optional[Callable] = None) -> Dict[str, Any]`
  - `discover_employee_posts(target_role: str, target_location: str, india_priority: bool = True, followed_companies: Sequence[str] = (), max_results: int = 8, search_fn: Optional[Callable] = None) -> Dict[str, Any]`
  - `find_company_referrers(company: str, target_role: str = "", college: str = "", max_results: int = 4, search_fn: Optional[Callable] = None) -> List[Dict[str, Any]]`

- [ ] **Step 1: Write failing tests in `backend/tests/test_discovery_sources.py`**
  Test India-priority + global queries, ATS public board parsing (Greenhouse & Lever JSON mocked cleanly via `urlopen` or `ats_fetcher`), public employee post email extraction, scam filtering, and referral finder filtering out HR/recruiters/interns while ranking explicit referral offers > alumni > hiring leads and never fabricating emails.
- [ ] **Step 2: Run test to verify it fails**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_discovery_sources.py -v`
  Expected: FAIL with `ModuleNotFoundError: No module named 'agents.discovery_sources'`
- [ ] **Step 3: Implement `backend/agents/discovery_sources.py`**
- [ ] **Step 4: Run tests to verify pass**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_discovery_sources.py -v`
  Expected: PASS

---

### Task 3: Email Dispatch & Upgraded Multi-Agent Job + Referral Runtime

**Files:**
- Create: `backend/agents/email_sender.py`
- Modify: `backend/agents/task_planner.py`
- Modify: `backend/agents/multi_agent_runtime.py`
- Test: `backend/tests/test_email_and_pipeline.py`
- Re-run: `backend/tests/test_task_planner.py`, `backend/tests/test_job_and_specialists.py`, `backend/tests/test_multi_agent_runtime.py`

**Interfaces:**
- Produces in `email_sender.py`:
  - `build_gmail_compose_url(to: str, subject: str, body: str) -> str`
  - `send_ready_email(to_email: str, subject: str, body: str, confirm_level3: bool = False, gmail_access_token: str = "", smtp_email: str = "", smtp_password: str = "") -> Dict[str, Any]`
- Updates in `task_planner.py` & `multi_agent_runtime.py`:
  - `build_job_search_plan(target_role="Any suitable role", target_location="Any location", include_hopin_market_intel=False, india_priority=False, followed_companies=(), college="")`
  - `_candidate_load`, `_jobs_discover`, `_jobs_hidden_discover`, `_jobs_normalize_dedupe`, `_jobs_score_fit`, `_referrals_discover`, `_applications_prepare_drafts` updated to carry `india_priority`, `followed_companies`, `college`, resume evidence, found referrers, and paired `ready_to_send` apply + referral packages.

- [ ] **Step 1: Write failing tests in `backend/tests/test_email_and_pipeline.py`**
  Test Level-3 confirmation rejection (`PermissionError`), Gmail compose fallback when credentials absent, SMTP/Gmail API dispatch path (mocked transport), and full DAG run producing paired `ready_to_send` application + referral packages with India-priority + followed companies.
- [ ] **Step 2: Run test to verify it fails**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_email_and_pipeline.py -v`
  Expected: FAIL with missing module / fields
- [ ] **Step 3: Implement `email_sender.py`, update `task_planner.py` & `multi_agent_runtime.py`**
- [ ] **Step 4: Run new and existing agent tests**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_email_and_pipeline.py backend/tests/test_task_planner.py backend/tests/test_job_and_specialists.py backend/tests/test_multi_agent_runtime.py -v`
  Expected: PASS

---

### Task 4: Backend API Wiring (Cloud + Local Job/Referral Hunt, Ready-to-Send & Draft Preview)

**Files:**
- Modify: `backend/main.py`
- Modify: `backend/agents/job_hunter.py`
- Test: `backend/tests/test_cloud_api.py`

**Interfaces:**
- `JobPlanExecuteRequest` gains `india_priority: bool = True`, `followed_companies: List[str]`, `college: str = ""`, `include_global: bool = True`
- `POST /api/jobs/execute` auto-loads active Supabase resume/profile when omitted, runs the durable DAG, and supports `POST /api/jobs/local-execute` or unified run inspection + `POST /api/jobs/import-run/{run_id}` (persists discovered jobs to `/api/cloud/jobs` or SQLite!)
- `POST /api/jobs/draft-pair` (stateless/cloud-compatible pre-written apply + referral generator that works for any job payload, including Supabase UUID jobs)
- `POST /api/jobs/ready-send` (Level-3 confirmed dispatch of pre-written apply + referral emails)
- `POST /api/cloud/chat` (runs assistant grounded in cloud profile/resume/memory and saves messages to Supabase)

- [ ] **Step 1: Add failing API integration tests to `backend/tests/test_cloud_api.py`**
  Test `/api/jobs/draft-pair`, `/api/jobs/ready-send` (403 without confirmation, 200 compose fallback with confirmation), `/api/jobs/execute` auto-loading Supabase resume & India-priority inputs, and `/api/jobs/import-run/{run_id}` persisting jobs to cloud store with tenant isolation.
- [ ] **Step 2: Run test to verify it fails**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest backend/tests/test_cloud_api.py -v`
  Expected: FAIL on missing endpoints/request fields
- [ ] **Step 3: Implement endpoints in `backend/main.py` and profile fields (`india_priority`, `followed_companies`, `college`) in `backend/agents/job_hunter.py`**
- [ ] **Step 4: Run full backend test suite**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests -v`
  Expected: PASS (0 failures)

---

### Task 5: Frontend Job Hunter, Ready-to-Send Queue, Durable Runs & Error Wiring

**Files:**
- Create: `frontend/src/components/JobHunterWorkspace.jsx`
- Modify: `frontend/src/components/WorkspaceApp.jsx`
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Wire cloud chat, durable Job/Referral hunt runner, SSE/polling progress, import-run, stateless `draft-pair`, and `ready-send` handlers in `frontend/src/App.jsx`**
- [ ] **Step 2: Build `frontend/src/components/JobHunterWorkspace.jsx`**
  Implement Hopin-inspired workspace with:
  - One-click **Run India + Global Job & Referral Hunt** panel (Role, Location, India Priority toggle, Followed Companies, College/Alumni) + live durable step progress / Cancel / Recover controls
  - **`Ready to send`** queue showing paired Application Email + Matched Referrers side-by-side with inline editing, `Show link`, `Send Apply + Referral` (Level 3 confirmation), and `Send all`
  - **`Today's Drop`** cards with simultaneous `Auto apply + Referral`, `Show link`, `Save`, `Skip`, and resume-evidence chips
  - **`Portal & Employee Radar`** + **`Applications & Referrals History`** + **`Profile, Resume & Email Setup`**
- [ ] **Step 3: Connect `JobHunterWorkspace.jsx`, `apiError` banner, `agentRuns`, and `memories` inside `frontend/src/components/WorkspaceApp.jsx`**
- [ ] **Step 4: Build frontend and verify zero Vite errors**
  Run: `npm --prefix frontend run build`
  Expected: `built in ...` with exit code 0

---

### Task 6: End-to-End Verification & Smoke Check

- [ ] **Step 1: Run complete backend test suite**
  Run: `PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests -v`
  Expected: 100% passing
- [ ] **Step 2: Run Python syntax/compile verification across all backend files**
  Run: `backend/.venv/bin/python -m compileall -q backend`
  Expected: exit code 0
- [ ] **Step 3: Run frontend production build**
  Run: `npm --prefix frontend run build`
  Expected: exit code 0
- [ ] **Step 4: Run live local API + UI smoke verification in browser (start local FastAPI + Vite cleanly or verify endpoints & UI flow), then report exact verified state and remaining cloud `.env` / merge steps.**
