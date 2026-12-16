# Multi-Agent Runtime

## What this milestone adds

Neural AI OS now has a specialist registry and a bounded asynchronous DAG executor.

- One coordinator validates plans and schedules dependency-safe batches.
- Research, browser, and system-health specialists have real, read-only action handlers.
- Job, coding, knowledge/memory, cloud-storage, calendar, and security specialists have explicit category ownership in the registry, but are marked `registered` until their cloud-backed tools are connected.
- Independent steps in the same dependency batch run concurrently, bounded by `max_concurrency` (1–8).
- Downstream steps are blocked if a dependency does not complete.
- Unknown actions and agent/action mismatches fail closed.
- Retries are available only for actions explicitly marked retry-safe.
- Only Level 1 read-only actions are currently executable. External submissions, emails, payments, account changes, and other side effects are not enabled by this endpoint.

## API

`GET /api/agents` returns the specialist catalog and the legacy registry.

`POST /api/agents/execute-plan` accepts a validated task plan:

```json
{
  "plan": {
    "objective": "Research a topic and run a health check",
    "max_concurrency": 2,
    "steps": [
      {
        "step_id": "research",
        "title": "Search public sources",
        "agent": "research_agent",
        "action": "research.search",
        "permission_level": 1,
        "inputs": { "query": "FastAPI async task orchestration", "max_results": 5 }
      },
      {
        "step_id": "health",
        "title": "Check system health",
        "agent": "system_agent",
        "action": "system.diagnostics",
        "permission_level": 1
      }
    ]
  }
}
```

The endpoint requires `Authorization: Bearer <Supabase access token>`. The response reports each step's actual state: `completed`, `failed`, `blocked`, `unavailable`, `rejected`, or `approval_required`, and includes the persisted `run_id`.

## Important current limitation

This first execution endpoint runs real registered actions but does **not yet persist task runs or step results to Supabase**. Its response explicitly reports `persistence: not_yet_cloud_backed`. Do not treat a response from this endpoint as a durable task history.

The execute endpoint now requires a verified Supabase bearer token, persists task_runs, task_steps and an activity event to the authenticated user's Supabase records, and exposes GET /api/agents/runs for that user's history. Step outcomes are written after the DAG finishes; this is durable history, not yet live streaming progress. The next milestone is incremental progress events, cancellation/restart recovery, and connection of the remaining specialist tools one category at a time. The existing legacy SQLite-backed features must not be used as a substitute for cloud persistence.
