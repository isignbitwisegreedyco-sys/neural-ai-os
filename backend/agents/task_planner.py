"""Typed, deterministic task-plan primitives for Neural AI OS.

This module is intentionally side-effect free. Model output must be converted to
these typed structures and validated before any registered tool is executed.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, Iterable, List, Sequence


@dataclass(frozen=True)
class PlanStep:
    step_id: str
    title: str
    agent: str
    action: str
    permission_level: int = 1
    depends_on: Sequence[str] = field(default_factory=tuple)
    inputs: Dict[str, Any] = field(default_factory=dict)
    timeout_seconds: int = 60
    max_retries: int = 0


@dataclass(frozen=True)
class TaskPlan:
    objective: str
    steps: Sequence[PlanStep]
    max_concurrency: int = 3
    plan_version: int = 1


class PlanValidationError(ValueError):
    """Raised when a task plan is unsafe or cannot be scheduled."""


def validate_plan(plan: TaskPlan) -> None:
    if not plan.objective.strip():
        raise PlanValidationError("Plan objective cannot be empty.")
    if not plan.steps:
        raise PlanValidationError("A plan must contain at least one step.")
    if not 1 <= plan.max_concurrency <= 8:
        raise PlanValidationError("max_concurrency must be between 1 and 8.")

    by_id: Dict[str, PlanStep] = {}
    for step in plan.steps:
        if not step.step_id or step.step_id in by_id:
            raise PlanValidationError(f"Missing or duplicate step_id: {step.step_id!r}")
        if not step.title.strip() or not step.agent.strip() or not step.action.strip():
            raise PlanValidationError(f"Step {step.step_id!r} is missing title, agent, or action.")
        if step.permission_level not in (1, 2, 3, 4):
            raise PlanValidationError(f"Step {step.step_id!r} has invalid permission level.")
        if not 1 <= step.timeout_seconds <= 3600:
            raise PlanValidationError(f"Step {step.step_id!r} has invalid timeout.")
        if not 0 <= step.max_retries <= 3:
            raise PlanValidationError(f"Step {step.step_id!r} has invalid max_retries.")
        by_id[step.step_id] = step

    for step in plan.steps:
        if step.step_id in step.depends_on:
            raise PlanValidationError(f"Step {step.step_id!r} cannot depend on itself.")
        unknown = set(step.depends_on) - set(by_id)
        if unknown:
            raise PlanValidationError(
                f"Step {step.step_id!r} depends on unknown steps: {sorted(unknown)}"
            )

    # Kahn's algorithm detects cycles and yields a deterministic execution order.
    topological_batches(plan)


def topological_batches(plan: TaskPlan) -> List[List[str]]:
    """Return dependency-safe parallel batches in stable declaration order."""
    by_id = {step.step_id: step for step in plan.steps}
    remaining = {step.step_id: set(step.depends_on) for step in plan.steps}
    completed: set[str] = set()
    batches: List[List[str]] = []

    while len(completed) < len(by_id):
        ready = [
            step.step_id
            for step in plan.steps
            if step.step_id not in completed and remaining[step.step_id] <= completed
        ]
        if not ready:
            blocked = sorted(set(by_id) - completed)
            raise PlanValidationError(f"Dependency cycle detected among: {blocked}")

        # Keep declaration order deterministic; the scheduler applies concurrency limits.
        batches.append(ready)
        completed.update(ready)

    return batches


def plan_to_dict(plan: TaskPlan) -> Dict[str, Any]:
    """Serialize a validated plan into JSON-compatible primitives."""
    validate_plan(plan)
    return {
        "objective": plan.objective,
        "max_concurrency": plan.max_concurrency,
        "plan_version": plan.plan_version,
        "steps": [
            {
                **asdict(step),
                "depends_on": list(step.depends_on),
            }
            for step in plan.steps
        ],
        "execution_batches": topological_batches(plan),
    }


def build_job_search_plan(
    target_role: str = "Any suitable role",
    target_location: str = "Any location",
    include_hopin_market_intel: bool = False,
    india_priority: bool = False,
    followed_companies: Sequence[str] = (),
    college: str = "",
) -> TaskPlan:
    """Build a safe research-first DAG; all outbound actions remain approval-gated."""
    companies = [str(c).strip() for c in (followed_companies or ()) if str(c).strip()]
    discovery_inputs = {
        "target_role": target_role,
        "target_location": target_location,
        "india_priority": bool(india_priority),
        "followed_companies": companies,
    }
    steps = [
        PlanStep("load_candidate", "Load candidate profile and resume evidence",
                 "memory_agent", "candidate.load", 1,
                 inputs={
                     "target_role": target_role,
                     "target_location": target_location,
                     "india_priority": bool(india_priority),
                     "followed_companies": companies,
                     "college": college.strip(),
                 }),
        PlanStep("discover_primary", "Discover roles from official company portals & job boards",
                 "job_hunter", "jobs.discover", 1, ("load_candidate",), inputs=dict(discovery_inputs)),
        PlanStep("discover_hidden", "Find public company employee & hiring-manager posts",
                 "research_agent", "jobs.hidden_discover", 1, ("load_candidate",), inputs=dict(discovery_inputs)),
        PlanStep("market_research", "Research role demand and market skills",
                 "research_agent", "market.research", 1, ("load_candidate",)),
    ]

    if include_hopin_market_intel:
        steps.append(
            PlanStep("hopin_market", "Read Hopin public India fresher-hiring market report",
                     "hopin_connector", "hopin.market_report", 1, ("load_candidate",))
        )
        market_dependencies = ("market_research", "hopin_market")
    else:
        market_dependencies = ("market_research",)

    steps.extend([
        PlanStep("normalize_dedupe", "Normalize, filter scams, and deduplicate opportunities",
                 "job_hunter", "jobs.normalize_dedupe", 1,
                 ("discover_primary", "discover_hidden")),
        PlanStep("score_fit", "Score role fit and hard eligibility against resume evidence",
                 "job_hunter", "jobs.score_fit", 1,
                 ("load_candidate", "normalize_dedupe", *market_dependencies),
                 {
                     "target_role": target_role,
                     "target_location": target_location,
                     "geography_scope": "india_priority_global" if india_priority else "global",
                     "india_priority": bool(india_priority),
                     "location_is_user_configured": True,
                 }),
        PlanStep("company_research", "Research shortlisted companies and role context",
                 "research_agent", "company.research", 1, ("score_fit",)),
        PlanStep("referral_research", "Find company referrers & draft tailored referral asks",
                 "referral_agent", "referrals.discover", 1, ("company_research", "load_candidate")),
        PlanStep("prepare_drafts", "Pre-write tailored apply + referral email pairs from resume",
                 "job_hunter", "applications.prepare_drafts", 1,
                 ("score_fit", "company_research", "referral_research")),
        PlanStep("approval_gate", "Present application and referral drafts in Ready to send",
                 "permission_manager", "approvals.request", 3,
                 ("prepare_drafts", "referral_research")),
        PlanStep("submit_approved", "Dispatch only explicitly approved applications",
                 "browser_agent", "applications.submit_approved", 3,
                 ("approval_gate",), max_retries=0),
        PlanStep("verify_track", "Verify submission evidence and update application tracker",
                 "job_hunter", "applications.verify_track", 1, ("submit_approved",)),
    ])
    scope_desc = f"India-priority & global ({target_location})" if india_priority else target_location
    plan = TaskPlan(
        objective=f"Find and prepare suitable {target_role} opportunities across {scope_desc}",
        steps=steps,
        max_concurrency=3,
    )
    validate_plan(plan)
    return plan
