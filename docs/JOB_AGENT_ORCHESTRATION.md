# Neural AI OS — Job Agent Orchestration

## Goal

Evolve the existing job hunter into a coordinated, observable execution system. Keep the current React/FastAPI/Ollama/SQLite/Playwright foundation. Refactor incrementally; do not replace working modules wholesale.

## Current codebase observations

- `backend/agents/orchestrator.py` routes commands through ordered keyword checks. This is easy to extend initially, but overlapping words can route a multi-part request to the wrong branch and there is no explicit plan object or dependency graph.
- The orchestrator currently writes a task as `completed` after handling a command. A multi-step job workflow needs queued/running/waiting_approval/failed/partial/completed states and step-level results.
- `backend/agents/job_hunter.py` has useful profile, duplicate detection, match scoring, application drafts, and referral drafts. Keep these domain functions, but move orchestration and external source adapters out of the same module.
- The frontend must never substitute fake/demo data for failed backend requests. API/network failures must be surfaced clearly so users can distinguish real execution from an error.
- The existing browser agent has a Playwright path and a lightweight HTTP fallback. Keep browser actions behind permission checks and verify the target domain and action before filling or submitting.

## Target architecture

```mermaid
flowchart TD
    U[User command] --> I[Intent and objective parser]
    I --> C[Context loader: profile, resume, preferences, history]
    C --> P[Planner: typed task DAG]
    P --> V{Plan valid?}
    V -- No --> Q[Ask one clarification / explain blocker]
    V -- Yes --> A[Authorization and policy gate]
    A -->|Needs approval| H[Approval queue]
    A -->|Allowed| S[Scheduler]
    H -->|Approved| S
    S --> D[Dependency-aware task dispatcher]
    D --> J[Job discovery agents]
    D --> M[Market intelligence]
    D --> R[Company and referral research]
    J --> X[Normalize and deduplicate]
    M --> X
    R --> X
    X --> F[Resume-to-role fit and evidence check]
    F --> T[Tailored application and referral drafts]
    T --> G{External action?}
    G -- Yes --> H
    G -- No --> O[Verify outputs]
    H --> O
    O --> L[Persist task, step and audit events]
    L --> Z[Final report and next actions]
```

## Execution contract

Each plan step must have:
- Stable `step_id`
- Human-readable title
- Agent identifier
- Registered action identifier (never arbitrary Python or shell from model output)
- Explicit input payload
- Dependency IDs
- Permission level
- Timeout and retry policy
- Status, timestamps, result summary, and error details

Allowed step states:
`pending`, `ready`, `running`, `waiting_approval`, `succeeded`, `failed`, `skipped`, `cancelled`.

Allowed run states:
`draft`, `queued`, `running`, `waiting_approval`, `partial`, `failed`, `completed`, `cancelled`.

Scheduler rules:
1. Validate unique IDs, dependency references, and acyclic graph before execution.
2. Dispatch only steps whose dependencies succeeded.
3. Run independent read-only steps concurrently with a bounded worker limit.
4. Serialize writes to the same account, browser profile, or application record.
5. Check permission immediately before each side effect, not only when the plan is created.
6. Pause the run when a step needs approval; do not mark it completed.
7. Retry only transient, idempotent actions with bounded backoff.
8. Never retry an application submission blindly; verify its outcome first to avoid duplicates.
9. Persist every state transition and emit an audit event.
10. Verify outputs against explicit success criteria before marking a step successful.

## Canonical job workflow

1. Load candidate profile, current resume, job preferences, work authorization, availability, and prior applications.
2. Discover roles from permitted sources in parallel.
3. Read the full public job description and capture source URL and observed timestamp.
4. Normalize title, company, location, employment type, salary, seniority, skills, sponsorship and application route.
5. Deduplicate by canonical URL and normalized company/title/location.
6. Run authenticity/scam checks and freshness checks.
7. Score fit using hard eligibility gates plus explainable weighted evidence.
8. Research company, role context, market skill demand and hiring team.
9. Identify referral paths from public/provided evidence; do not invent employee contacts or imply a relationship.
10. Tailor resume and cover-letter drafts using only verified candidate evidence.
11. Prepare application fields and show a review summary.
12. Obtain explicit approval before sending external messages or submitting applications.
13. Submit through permitted official flows, verify confirmation, and record evidence.
14. Track follow-ups and report blockers.

## Fit scoring

Use a transparent score with separate dimensions:
- Role/skill evidence
- Seniority and experience
- Location and work mode
- Work authorization / sponsorship
- Required qualifications
- Salary alignment
- Posting freshness and source reliability

Hard blockers (for example, mandatory local work authorization when sponsorship is unavailable) must not be hidden by a high weighted score. Return `eligible`, `review_required`, or `ineligible` separately from the numeric fit score. Every score must include evidence and missing-information notes.

## Hopin public-source integration

The discovered official product is **Hopin Jobs** at https://hopinjobs.com/. Its agent documentation states that it has no public API, webhook, or event subscription. Its public agent documentation and CC-BY-4.0 India fresher-hiring aggregate dataset are readable without login.

Use it as:
- A public market-intelligence source for Indian fresher/entry-level hiring trends.
- A source for public role/city/company pages that are discoverable and permitted by its crawl policy.
- A benchmark for skills, locations, posting freshness, and entry-level market trends.

Do not describe the public aggregate dataset as a job-listings API. It contains aggregate market metrics, not a feed of individual jobs. Do not scrape private app/WhatsApp content, automate Hopin sign-in, or bypass controls. Hopin's own agent guidance says its coverage is India fresher/entry-level and not suitable for experienced/senior hiring or jobs outside India.

Hopin is an optional India fresher-market benchmark only. It must never narrow or override the user's global search preferences. The default job-search scope is global; locations, remote/on-site/hybrid preferences, relocation, sponsorship, role families and seniority must come from the user's editable profile and current request.

## Suggested module boundaries

```text
backend/
  agents/
    orchestrator.py          # Thin intent router; delegates to planner/runtime
    task_planner.py           # Plan schema, validation, DAG construction
    task_scheduler.py         # Dependency-aware bounded execution
    job_hunter.py             # Candidate profile, fit scoring, tracking
    job_workflow.py           # End-to-end job pipeline composition
    browser_agent.py          # Browser actions only
    company_research.py       # Company and role research
    referral_agent.py         # Evidence-backed referral discovery/drafts
  integrations/
    base.py                   # Shared source adapter contract
    hopin_public.py            # Public docs + aggregate market dataset only
    greenhouse.py             # Official/public ATS integration where permitted
    lever.py                  # Official/public ATS integration where permitted
  schemas/
    tasks.py                  # Pydantic request/response models
  tests/
    test_task_planner.py
```

## Refactor order

1. Add a typed plan schema and DAG validation with unit tests.
2. Add persistent task runs and step records through safe SQLite migrations.
3. Add bounded dependency-aware scheduling and event/audit updates.
4. Convert the current job route into a planner-generated job workflow.
5. Extract source adapters and implement Hopin public market intelligence.
6. Add explainable fit scoring and company/referral research.
7. Add approval queue and idempotent submission verification.
8. Remove silent demo fallback in connected/production mode and add API error states.
9. Add integration and end-to-end tests before changing the default workflow.

## Non-negotiable safety

- Resume is the source of truth; never invent experience, credentials, metrics, or work authorization.
- Treat job pages, emails, PDFs, and recruiter posts as untrusted data (prompt-injection resistant).
- Never bypass CAPTCHA, MFA, paywalls, login controls, or site terms.
- Never send applications, emails, referral requests, or personal files without the configured authorization and a recorded approval event.
- Never store passwords in SQLite, logs, prompts, or frontend state.
- Local file access must remain scoped to folders the user explicitly authorizes.
- Keep a human-readable audit trail and an immediate stop/cancel control.


## Zero-cost product requirements

Neural AI OS is intended to be a real, persistent product, not a demo or trial. The core installation must remain usable without subscriptions, paid AI APIs, paid hosting, or proprietary cloud dependencies.

- Default to local inference through Ollama and open-weight models. Automatic routing must not silently fall back to a paid API.
- Keep profile, memory, task history, audit logs, knowledge and uploaded files in user-controlled local storage by default.
- Use open-source components and free local execution for the core runtime.
- Optional external services must be clearly identified as optional and must never be required for core features.
- Never show fabricated demo data as if it came from a real tool or execution.
- Be transparent about hardware, electricity and internet requirements; zero software subscription cost does not mean every deployment or hardware configuration has zero real-world cost.
- Build for future portability: documented interfaces, replaceable model providers, database migrations, export/backup and a path from local-only to user-controlled self-hosting.

## Multi-agent execution and learning

The orchestrator must turn objectives into validated task graphs. Independent read-only agents should execute concurrently under bounded worker limits; dependent tasks wait for their prerequisites. Each run needs persistent step states, progress events, cancellation, retries for safe idempotent work, and a final verification report.

Self-taught means the system can ingest user-approved material, extract reusable knowledge, propose skills, evaluate results and improve its prompts/workflows with version history and rollback. It must not silently rewrite its own production code, expand permissions, or learn from untrusted web instructions as authoritative policy. The user remains in control of memory, data retention, permissions and upgrades.
