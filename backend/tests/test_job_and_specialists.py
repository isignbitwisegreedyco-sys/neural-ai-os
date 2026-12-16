"""Tests for connected specialists (Job Hunter, Coding, Browser, Research) and approval gates."""
import asyncio
import unittest

from agents.multi_agent_runtime import agent_catalog, execute_plan
from agents.task_planner import build_job_search_plan, plan_to_dict


class SpecialistsAndJobHunterTests(unittest.TestCase):
    def test_specialists_are_active_in_catalog(self):
        by_id = {a["id"]: a for a in agent_catalog()}
        for required in ("job_hunter", "coding_agent", "browser_agent", "research_agent"):
            self.assertEqual(by_id[required]["status"], "active")
            self.assertTrue(len(by_id[required]["actions"]) >= 1)

    def test_coding_specialist_analyzes_and_executes_python(self):
        plan = {
            "objective": "Analyze and run a Python snippet",
            "steps": [
                {
                    "step_id": "analyze",
                    "title": "Static AST check",
                    "agent": "coding_agent",
                    "action": "coding.analyze_code",
                    "permission_level": 1,
                    "inputs": {"code": "def add(a, b):\n    return a + b\nprint(add(2, 3))\n"},
                },
                {
                    "step_id": "run",
                    "title": "Run Python sandbox",
                    "agent": "coding_agent",
                    "action": "coding.run_python",
                    "permission_level": 1,
                    "depends_on": ["analyze"],
                    "inputs": {"code": "def add(a, b):\n    return a + b\nprint(add(2, 3))\n"},
                },
            ],
        }
        result = asyncio.run(execute_plan(plan))
        self.assertEqual(result["status"], "completed")
        self.assertTrue(result["steps"]["analyze"]["result"]["valid_syntax"])
        self.assertIn("add", result["steps"]["analyze"]["result"]["functions"])
        self.assertEqual(result["steps"]["run"]["result"]["exit_code"], 0)
        self.assertEqual(result["steps"]["run"]["result"]["stdout"].strip(), "5")

    def test_global_job_hunter_executes_end_to_end_and_pauses_at_approval_gate(self):
        plan = plan_to_dict(
            build_job_search_plan(target_role="Backend Engineer", target_location="Remote / Europe")
        )
        seed_jobs = [
            {
                "title": "Senior Backend Engineer (Python)",
                "company": "Acme Cloud",
                "location": "Remote (Europe / Global)",
                "source": "Direct ATS Careers",
                "source_url": "/careers/backend-001",
                "snippet": "Python FastAPI Postgres distributed systems.",
            },
            {
                "title": "Senior Backend Engineer (Python)",
                "company": "Acme Cloud",
                "location": "Remote (Europe / Global)",
                "source": "Hidden Social Post",
                "source_url": "/careers/backend-001",
                "snippet": "Duplicate URL should be deduplicated.",
            },
        ]
        for step in plan["steps"]:
            if step["step_id"] == "load_candidate":
                step["inputs"] = {
                    "candidate_name": "Jordan Lee",
                    "target_role": "Backend Engineer",
                    "target_location": "Remote / Europe",
                    "skills": ["Python", "FastAPI", "Postgres"],
                }
            elif step["step_id"] in {"discover_primary", "discover_hidden"}:
                step["inputs"] = {"seed_jobs": seed_jobs}
            elif step["step_id"] in {"market_research", "company_research"}:
                step["inputs"] = {"offline_mode": True}

        # Without explicit approval, Level 3 approval_gate must pause!
        result = asyncio.run(execute_plan(plan))
        self.assertEqual(result["status"], "waiting_approval")
        self.assertEqual(result["steps"]["normalize_dedupe"]["result"]["deduped_count"], 1)
        self.assertEqual(result["steps"]["score_fit"]["result"]["shortlist"][0]["company"], "Acme Cloud")
        self.assertGreaterEqual(result["steps"]["score_fit"]["result"]["shortlist"][0]["match_score"], 85)
        self.assertEqual(result["steps"]["prepare_drafts"]["result"]["draft_count"], 1)
        self.assertEqual(result["steps"]["approval_gate"]["status"], "approval_required")
        self.assertEqual(result["steps"]["submit_approved"]["status"], "blocked")

        # With explicit approval for Level 3 steps, full pipeline completes!
        approved_result = asyncio.run(
            execute_plan(plan, approved_steps=["approval_gate", "submit_approved"])
        )
        self.assertEqual(approved_result["status"], "completed")
        self.assertTrue(approved_result["steps"]["verify_track"]["result"]["verified"])


if __name__ == "__main__":
    unittest.main()
