"""Unit tests for deterministic task-plan validation."""
import unittest

from agents.task_planner import (
    PlanStep,
    PlanValidationError,
    TaskPlan,
    build_job_search_plan,
    topological_batches,
    validate_plan,
)


class TaskPlannerTests(unittest.TestCase):
    def test_job_plan_is_valid_and_dependency_ordered(self):
        plan = build_job_search_plan("Any suitable role", "Any location")
        validate_plan(plan)
        batches = topological_batches(plan)
        flattened = [step_id for batch in batches for step_id in batch]
        self.assertEqual(len(flattened), len(set(flattened)))
        self.assertLess(flattened.index("load_candidate"), flattened.index("discover_primary"))
        self.assertLess(flattened.index("score_fit"), flattened.index("prepare_drafts"))
        self.assertLess(flattened.index("approval_gate"), flattened.index("submit_approved"))

    def test_global_defaults_do_not_assume_a_role_or_country(self):
        plan = build_job_search_plan()
        self.assertIn("Any suitable role", plan.objective)
        self.assertIn("Any location", plan.objective)
        score_step = next(step for step in plan.steps if step.step_id == "score_fit")
        self.assertEqual(score_step.inputs["geography_scope"], "global")
        self.assertTrue(score_step.inputs["location_is_user_configured"])

    def test_hopin_is_optional_and_not_mandatory(self):
        plan = build_job_search_plan()
        self.assertNotIn("hopin_market", [step.step_id for step in plan.steps])
        with_hopin = build_job_search_plan(
            "Graduate Analyst", "India", include_hopin_market_intel=True
        )
        self.assertIn("hopin_market", [step.step_id for step in with_hopin.steps])

    def test_unknown_dependency_is_rejected(self):
        plan = TaskPlan("bad", [
            PlanStep("a", "A", "agent", "action", depends_on=("missing",))
        ])
        with self.assertRaises(PlanValidationError):
            validate_plan(plan)

    def test_cycle_is_rejected(self):
        plan = TaskPlan("cycle", [
            PlanStep("a", "A", "agent", "action", depends_on=("b",)),
            PlanStep("b", "B", "agent", "action", depends_on=("a",)),
        ])
        with self.assertRaises(PlanValidationError):
            validate_plan(plan)

    def test_duplicate_step_ids_are_rejected(self):
        plan = TaskPlan("duplicate", [
            PlanStep("a", "A", "agent", "action"),
            PlanStep("a", "Again", "agent", "action"),
        ])
        with self.assertRaises(PlanValidationError):
            validate_plan(plan)


if __name__ == "__main__":
    unittest.main()
