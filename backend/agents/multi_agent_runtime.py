"""Bounded multi-agent DAG runtime with explicit, read-only action registration.

Only actions registered below can execute. Unknown actions fail closed. Side-effecting
actions are intentionally not registered until cloud persistence and approval workflows
are connected end-to-end.
"""
from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass
from typing import Any, Awaitable, Callable, Dict, List

from agents.browser_agent import browse_webpage, web_search
from agents.self_evolve import run_diagnostics
from agents.task_planner import PlanStep, PlanValidationError, TaskPlan, plan_to_dict, validate_plan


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


async def _research_search(inputs: Dict[str, Any], _: Dict[str, Any]) -> Dict[str, Any]:
    query = str(inputs.get("query", "")).strip()
    if not query or len(query) > 500:
        raise ValueError("research.search requires a query of 1–500 characters.")
    limit = max(1, min(int(inputs.get("max_results", 6)), 10))
    result = await asyncio.to_thread(web_search, query, limit)
    return {"query": query, "results": result.get("results", []), "count": len(result.get("results", []))}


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


async def _system_diagnostics(_: Dict[str, Any], __: Dict[str, Any]) -> Dict[str, Any]:
    return await asyncio.to_thread(run_diagnostics)


AGENTS: tuple[AgentDefinition, ...] = (
    AgentDefinition("coordinator", "Neural Coordinator", "orchestration",
                    "Validates objectives, builds task graphs, routes work and verifies dependencies.",
                    "active", ()),
    AgentDefinition("research_agent", "Research Specialist", "research",
                    "Searches public sources and returns source-backed findings.",
                    "active", ("research.search",)),
    AgentDefinition("browser_agent", "Browser Specialist", "browser",
                    "Reads public webpages; form submission and account actions remain approval-gated.",
                    "active", ("browser.browse",)),
    AgentDefinition("job_hunter", "Global Job Specialist", "jobs",
                    "Owns global job discovery, fit analysis, application drafting and tracking.",
                    "registered", ()),
    AgentDefinition("coding_agent", "Coding Specialist", "coding",
                    "Owns code analysis, project changes, sandbox execution and test verification.",
                    "registered", ()),
    AgentDefinition("knowledge_agent", "Knowledge & Memory Specialist", "knowledge",
                    "Owns user-approved knowledge ingestion, retrieval, memory and skill proposals.",
                    "registered", ()),
    AgentDefinition("storage_agent", "Cloud Storage Specialist", "storage",
                    "Owns authenticated cloud files, metadata, quotas, export and deletion.",
                    "registered", ()),
    AgentDefinition("calendar_agent", "Calendar & Scheduling Specialist", "calendar",
                    "Owns calendar lookup, scheduling and invitation workflows.",
                    "registered", ()),
    AgentDefinition("system_agent", "System Health Specialist", "system",
                    "Runs read-only diagnostics and reports service health.",
                    "active", ("system.diagnostics",)),
    AgentDefinition("security_agent", "Security & Permission Specialist", "security",
                    "Checks permission boundaries, risk levels and approval requirements.",
                    "registered", ()),
)

_ACTIONS: Dict[str, ActionDefinition] = {
    "research.search": ActionDefinition(
        "research.search", "research_agent", 1,
        "Search public web sources (read-only).", _research_search),
    "browser.browse": ActionDefinition(
        "browser.browse", "browser_agent", 1,
        "Read a public webpage (read-only).", _browser_browse),
    "system.diagnostics": ActionDefinition(
        "system.diagnostics", "system_agent", 1,
        "Run read-only backend diagnostics.", _system_diagnostics),
}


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


def _parse_plan(payload: Dict[str, Any]) -> TaskPlan:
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


async def execute_plan(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Execute ready DAG steps concurrently; failed dependencies block downstream work."""
    plan = _parse_plan(payload)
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
                "status": "blocked", "agent": step.agent, "action": step.action,
                "error": "Dependencies did not complete: " + ", ".join(failed_dependencies),
            }
            return

        action = _ACTIONS.get(step.action)
        if not action:
            states[step.step_id] = {
                "status": "unavailable", "agent": step.agent, "action": step.action,
                "error": "No executable handler is registered for this action yet.",
            }
            return
        if action.agent_id != step.agent:
            states[step.step_id] = {
                "status": "rejected", "agent": step.agent, "action": step.action,
                "error": "The requested agent does not own this action.",
            }
            return
        if step.permission_level < action.permission_level:
            states[step.step_id] = {
                "status": "rejected", "agent": step.agent, "action": step.action,
                "error": "The plan requested a lower permission level than this action requires.",
            }
            return
        if step.permission_level > 1:
            states[step.step_id] = {
                "status": "approval_required", "agent": step.agent, "action": step.action,
                "error": "This runtime currently executes read-only Level 1 actions only.",
            }
            return

        dependency_results = {dep: states[dep].get("result") for dep in step.depends_on}
        attempts = 0
        async with semaphore:
            while True:
                attempts += 1
                try:
                    result = await asyncio.wait_for(
                        action.handler(dict(step.inputs), dependency_results),
                        timeout=step.timeout_seconds,
                    )
                    states[step.step_id] = {
                        "status": "completed", "agent": step.agent, "action": step.action,
                        "attempts": attempts, "result": result,
                    }
                    return
                except Exception as exc:
                    if attempts > step.max_retries or not action.retry_safe:
                        states[step.step_id] = {
                            "status": "failed", "agent": step.agent, "action": step.action,
                            "attempts": attempts, "error": str(exc),
                        }
                        return

    # Run one dependency-safe batch at a time; members of a batch run concurrently.
    from agents.task_planner import topological_batches
    for batch in topological_batches(plan):
        await asyncio.gather(*(run_step(by_id[step_id]) for step_id in batch))

    completed = sum(1 for state in states.values() if state["status"] == "completed")
    return {
        "objective": plan.objective,
        "status": "completed" if completed == len(plan.steps) else "partial",
        "completed_steps": completed,
        "total_steps": len(plan.steps),
        "elapsed_ms": round((time.monotonic() - started) * 1000),
        "plan": plan_to_dict(plan),
        "steps": states,
        # The API layer persists this result to the authenticated Supabase account.
        # The runtime itself remains stateless and never writes user data locally.
        "persistence": "pending_api_persistence",
    }
