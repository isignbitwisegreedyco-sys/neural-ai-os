"""Tests for specialist registry and bounded DAG execution."""
import unittest
from unittest.mock import patch

from agents.multi_agent_runtime import agent_catalog, execute_plan


class MultiAgentRuntimeTests(unittest.IsolatedAsyncioTestCase):
    def test_registry_separates_active_from_registered(self):
        catalog = {agent["id"]: agent for agent in agent_catalog()}
        self.assertEqual(catalog["research_agent"]["status"], "active")
        self.assertEqual(catalog["job_hunter"]["status"], "active")
        self.assertIn("jobs.discover", catalog["job_hunter"]["actions"])
        self.assertEqual(catalog["storage_agent"]["status"], "registered")
        self.assertEqual(catalog["storage_agent"]["actions"], [])

    async def test_independent_actions_execute_and_downstream_waits(self):
        plan = {
            "objective": "Run independent health and research checks",
            "max_concurrency": 2,
            "steps": [
                {"step_id": "research", "title": "Search", "agent": "research_agent",
                 "action": "research.search", "inputs": {"query": "Python FastAPI"}},
                {"step_id": "health", "title": "Health", "agent": "system_agent",
                 "action": "system.diagnostics"},
                {"step_id": "followup", "title": "Dependent", "agent": "research_agent",
                 "action": "research.search", "depends_on": ["research"],
                 "inputs": {"query": "async task queues"}},
            ],
        }
        fake_search = {"results": [{"title": "Example", "url": "https://example.com"}]}
        with patch("agents.multi_agent_runtime.web_search", return_value=fake_search), \
             patch("agents.multi_agent_runtime.run_diagnostics", return_value={"ok": True}):
            result = await execute_plan(plan)
        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["completed_steps"], 3)
        self.assertEqual(result["steps"]["followup"]["status"], "completed")

    async def test_unregistered_action_fails_closed(self):
        result = await execute_plan({
            "objective": "Do not run unknown tools",
            "steps": [{"step_id": "x", "title": "Unknown", "agent": "job_hunter",
                       "action": "jobs.submit"}],
        })
        self.assertEqual(result["steps"]["x"]["status"], "unavailable")

    async def test_wrong_agent_cannot_call_action(self):
        result = await execute_plan({
            "objective": "Enforce ownership",
            "steps": [{"step_id": "x", "title": "Search", "agent": "job_hunter",
                       "action": "research.search", "inputs": {"query": "test"}}],
        })
        self.assertEqual(result["steps"]["x"]["status"], "rejected")

    async def test_failed_dependency_blocks_downstream(self):
        result = await execute_plan({
            "objective": "Block dependent steps",
            "steps": [
                {"step_id": "first", "title": "Bad search", "agent": "research_agent",
                 "action": "research.search", "inputs": {}},
                {"step_id": "next", "title": "Next", "agent": "research_agent",
                 "action": "research.search", "depends_on": ["first"],
                 "inputs": {"query": "never runs"}},
            ],
        })
        self.assertEqual(result["steps"]["first"]["status"], "failed")
        self.assertEqual(result["steps"]["next"]["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
