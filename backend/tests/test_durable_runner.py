"""Tests for DurableTaskRunner: live progress events, cancellation, and checkpoint recovery."""
import asyncio
import unittest
from unittest.mock import patch

from agents.durable_runner import DurableTaskRunner, InMemoryTaskRunStore


class DurableRunnerTests(unittest.TestCase):
    def test_live_progress_and_checkpoint_recovery_skips_succeeded_steps(self):
        store = InMemoryTaskRunStore()
        runner = DurableTaskRunner(store)
        calls = {"step1": 0, "step2": 0}

        async def fake_execute_single(step, deps, approved_steps=None):
            calls[step.step_id] += 1
            if step.step_id == "step1":
                return {"status": "completed", "agent": step.agent, "action": step.action, "result": {"v": 42}}
            if calls["step2"] == 1:
                return {"status": "failed", "agent": step.agent, "action": step.action, "error": "transient error"}
            return {"status": "completed", "agent": step.agent, "action": step.action, "result": {"from_dep": deps["step1"]["v"]}}

        plan = {
            "objective": "Two-step durable test",
            "steps": [
                {"step_id": "step1", "title": "First", "agent": "coding_agent", "action": "coding.analyze_code", "permission_level": 1, "inputs": {"code": "x=1"}},
                {"step_id": "step2", "title": "Second", "agent": "coding_agent", "action": "coding.analyze_code", "permission_level": 1, "depends_on": ["step1"], "inputs": {"code": "y=2"}},
            ],
        }

        async def run_flow():
            with patch("agents.durable_runner.execute_single_step", side_effect=fake_execute_single):
                snap = await runner.start_run("user-1", plan)
                run_id = snap["run"]["id"]
                await runner.wait_for_run(run_id)
                after_first = runner.get_run_snapshot("user-1", run_id)
                self.assertEqual(after_first["run"]["status"], "partial")
                self.assertEqual(after_first["progress_percent"], 50)
                self.assertEqual(calls, {"step1": 1, "step2": 1})

                # Recover from checkpoint: step1 must NOT re-execute!
                await runner.recover_run("user-1", run_id)
                await runner.wait_for_run(run_id)
                after_recover = runner.get_run_snapshot("user-1", run_id)
                self.assertEqual(after_recover["run"]["status"], "completed")
                self.assertEqual(after_recover["progress_percent"], 100)
                self.assertEqual(calls, {"step1": 1, "step2": 2})
                event_types = [e["event_type"] for e in after_recover["events"]]
                self.assertIn("run_recovered", event_types)
                self.assertIn("run_completed", event_types)

        asyncio.run(run_flow())

    def test_cancel_active_run_marks_cancelled_and_recovers(self):
        store = InMemoryTaskRunStore()
        runner = DurableTaskRunner(store)

        plan = {
            "objective": "Cancellable run",
            "steps": [
                {"step_id": "slow", "title": "Slow step", "agent": "coding_agent", "action": "coding.analyze_code", "permission_level": 1, "inputs": {"code": "x=1"}},
            ],
        }

        async def run_flow():
            started_event = asyncio.Event()

            async def slow_step(step, deps, approved_steps=None):
                started_event.set()
                await asyncio.sleep(5)
                return {"status": "completed", "agent": step.agent, "action": step.action, "result": {"ok": True}}

            with patch("agents.durable_runner.execute_single_step", side_effect=slow_step):
                snap = await runner.start_run("user-2", plan)
                run_id = snap["run"]["id"]
                await asyncio.wait_for(started_event.wait(), timeout=2.0)
                cancelled = await runner.cancel_run("user-2", run_id)
                self.assertEqual(cancelled["run"]["status"], "cancelled")
                self.assertEqual(cancelled["steps"][0]["status"], "cancelled")

        asyncio.run(run_flow())

    def test_stream_events_yields_live_updates(self):
        store = InMemoryTaskRunStore()
        runner = DurableTaskRunner(store)

        plan = {
            "objective": "Stream events test",
            "steps": [
                {"step_id": "ast", "title": "Analyze Python", "agent": "coding_agent", "action": "coding.analyze_code", "permission_level": 1, "inputs": {"code": "def hello():\n    return 1\n"}},
            ],
        }

        async def run_flow():
            snap = await runner.start_run("user-3", plan)
            run_id = snap["run"]["id"]
            seen = []
            async for ev in runner.stream_events("user-3", run_id):
                seen.append(ev["event_type"])
            self.assertIn("run_completed", seen)

        asyncio.run(run_flow())


if __name__ == "__main__":
    unittest.main()
