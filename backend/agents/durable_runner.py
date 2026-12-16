"""Durable multi-agent task execution with live progress, cancellation, and checkpoint recovery.

Persists task_runs, task_steps, and activity_events through an owner-scoped store
(Supabase CloudDataStore in production, or InMemoryTaskRunStore in unit tests).
"""
from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Dict, Iterable, List, Optional, Protocol

from agents.multi_agent_runtime import execute_single_step, parse_plan
from agents.task_planner import plan_to_dict, topological_batches


def _utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class TaskRunStore(Protocol):
    def create_run(self, user_id: str, values: Dict[str, Any]) -> dict: ...
    def update_run(self, user_id: str, run_id: str, values: Dict[str, Any]) -> dict: ...
    def get_run(self, user_id: str, run_id: str) -> Optional[dict]: ...
    def list_runs(self, user_id: str, limit: int = 25) -> List[dict]: ...
    def create_step(self, user_id: str, values: Dict[str, Any]) -> dict: ...
    def update_step(self, user_id: str, step_id: str, values: Dict[str, Any]) -> dict: ...
    def list_steps(self, user_id: str, run_id: str) -> List[dict]: ...
    def append_event(self, user_id: str, values: Dict[str, Any]) -> dict: ...
    def list_events(self, user_id: str, run_id: str, limit: int = 100) -> List[dict]: ...


class SupabaseTaskRunStore:
    """Owner-scoped Supabase Postgres persistence for durable task runs."""

    def __init__(self, data_store: Any):
        self.data = data_store

    def create_run(self, user_id: str, values: Dict[str, Any]) -> dict:
        return self.data.insert_owned("task_runs", user_id, values)

    def update_run(self, user_id: str, run_id: str, values: Dict[str, Any]) -> dict:
        return self.data.update_owned("task_runs", user_id, run_id, {**values, "updated_at": _utc_iso()})

    def get_run(self, user_id: str, run_id: str) -> Optional[dict]:
        return self.data.get_owned("task_runs", user_id, run_id)

    def list_runs(self, user_id: str, limit: int = 25) -> List[dict]:
        return self.data.list_owned("task_runs", user_id, limit=limit)

    def create_step(self, user_id: str, values: Dict[str, Any]) -> dict:
        return self.data.insert_owned("task_steps", user_id, values)

    def update_step(self, user_id: str, step_id: str, values: Dict[str, Any]) -> dict:
        return self.data.update_owned("task_steps", user_id, step_id, values)

    def list_steps(self, user_id: str, run_id: str) -> List[dict]:
        return self.data.list_owned(
            "task_steps", user_id, limit=200, order_by="created_at", desc=False, filters={"run_id": run_id}
        )

    def append_event(self, user_id: str, values: Dict[str, Any]) -> dict:
        return self.data.insert_owned("activity_events", user_id, values)

    def list_events(self, user_id: str, run_id: str, limit: int = 100) -> List[dict]:
        return self.data.list_owned(
            "activity_events", user_id, limit=limit, order_by="created_at", desc=False, filters={"run_id": run_id}
        )


class InMemoryTaskRunStore:
    """Owner-scoped in-memory store for deterministic automated testing."""

    def __init__(self) -> None:
        self.runs: Dict[str, dict] = {}
        self.steps: Dict[str, dict] = {}
        self.events: List[dict] = []

    def create_run(self, user_id: str, values: Dict[str, Any]) -> dict:
        row = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "created_at": _utc_iso(),
            "updated_at": _utc_iso(),
            **values,
        }
        self.runs[row["id"]] = row
        return dict(row)

    def update_run(self, user_id: str, run_id: str, values: Dict[str, Any]) -> dict:
        row = self.runs.get(run_id)
        if not row or row["user_id"] != user_id:
            raise LookupError("Owned task_runs record was not found")
        row.update({**values, "updated_at": _utc_iso()})
        return dict(row)

    def get_run(self, user_id: str, run_id: str) -> Optional[dict]:
        row = self.runs.get(run_id)
        if not row or row["user_id"] != user_id:
            return None
        return dict(row)

    def list_runs(self, user_id: str, limit: int = 25) -> List[dict]:
        owned = [dict(r) for r in self.runs.values() if r["user_id"] == user_id]
        owned.sort(key=lambda r: r["created_at"], reverse=True)
        return owned[:limit]

    def create_step(self, user_id: str, values: Dict[str, Any]) -> dict:
        row = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "created_at": _utc_iso(),
            "started_at": None,
            "finished_at": None,
            "output_json": {},
            "error_text": None,
            **values,
        }
        self.steps[row["id"]] = row
        return dict(row)

    def update_step(self, user_id: str, step_id: str, values: Dict[str, Any]) -> dict:
        row = self.steps.get(step_id)
        if not row or row["user_id"] != user_id:
            raise LookupError("Owned task_steps record was not found")
        row.update(values)
        return dict(row)

    def list_steps(self, user_id: str, run_id: str) -> List[dict]:
        owned = [
            dict(s) for s in self.steps.values()
            if s["user_id"] == user_id and s["run_id"] == run_id
        ]
        owned.sort(key=lambda s: s["created_at"])
        return owned

    def append_event(self, user_id: str, values: Dict[str, Any]) -> dict:
        row = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "created_at": _utc_iso(),
            **values,
        }
        self.events.append(row)
        return dict(row)

    def list_events(self, user_id: str, run_id: str, limit: int = 100) -> List[dict]:
        owned = [
            dict(e) for e in self.events
            if e["user_id"] == user_id and e.get("run_id") == run_id
        ]
        return owned[-limit:]


_STATUS_TO_DB = {
    "completed": "succeeded",
    "failed": "failed",
    "blocked": "skipped",
    "unavailable": "skipped",
    "rejected": "skipped",
    "approval_required": "waiting_approval",
}

_TERMINAL_RUN_STATUSES = {"completed", "failed", "cancelled", "partial", "waiting_approval"}


class DurableTaskRunner:
    """Coordinates background durable DAG runs with live progress, cancellation, and recovery."""

    def __init__(self, store: TaskRunStore) -> None:
        self.store = store
        self._active_tasks: Dict[str, asyncio.Task] = {}
        self._cancel_flags: Dict[str, asyncio.Event] = {}
        self._subscribers: Dict[str, List[asyncio.Queue]] = {}

    def _emit(
        self,
        user_id: str,
        run_id: str,
        event_type: str,
        payload: Dict[str, Any],
        step_id: Optional[str] = None,
    ) -> dict:
        event = self.store.append_event(
            user_id,
            {
                "run_id": run_id,
                "step_id": step_id,
                "event_type": event_type,
                "payload": payload,
            },
        )
        for queue in list(self._subscribers.get(run_id, [])):
            queue.put_nowait(event)
        return event

    async def start_run(
        self,
        user_id: str,
        plan_payload: Dict[str, Any],
        approved_steps: Optional[Iterable[str]] = None,
    ) -> Dict[str, Any]:
        plan = parse_plan(plan_payload)
        plan_dict = plan_to_dict(plan)
        run = self.store.create_run(
            user_id,
            {
                "objective": plan.objective,
                "status": "queued",
                "plan_json": plan_dict,
                "result_json": {"completed_steps": 0, "total_steps": len(plan.steps)},
            },
        )
        run_id = run["id"]
        step_rows: Dict[str, dict] = {}
        for step in plan.steps:
            step_rows[step.step_id] = self.store.create_step(
                user_id,
                {
                    "run_id": run_id,
                    "step_key": step.step_id,
                    "agent_key": step.agent,
                    "action_key": step.action,
                    "status": "pending",
                    "dependencies": list(step.depends_on),
                    "input_json": dict(step.inputs),
                },
            )

        self._emit(user_id, run_id, "run_queued", {"objective": plan.objective, "total_steps": len(plan.steps)})
        self._launch_background(user_id, run_id, plan_dict, step_rows, set(approved_steps or ()))
        return self.get_run_snapshot(user_id, run_id)

    def _launch_background(
        self,
        user_id: str,
        run_id: str,
        plan_dict: Dict[str, Any],
        step_rows: Dict[str, dict],
        approved_set: set[str],
    ) -> None:
        cancel_event = asyncio.Event()
        self._cancel_flags[run_id] = cancel_event
        task = asyncio.create_task(
            self._execute_loop(user_id, run_id, plan_dict, step_rows, approved_set, cancel_event)
        )
        self._active_tasks[run_id] = task

    async def _execute_loop(
        self,
        user_id: str,
        run_id: str,
        plan_dict: Dict[str, Any],
        step_rows: Dict[str, dict],
        approved_set: set[str],
        cancel_event: asyncio.Event,
    ) -> None:
        plan = parse_plan(plan_dict)
        by_id = {step.step_id: step for step in plan.steps}
        semaphore = asyncio.Semaphore(plan.max_concurrency)

        self.store.update_run(user_id, run_id, {"status": "running"})
        self._emit(user_id, run_id, "run_started", {"total_steps": len(plan.steps)})

        try:
            for batch in topological_batches(plan):
                if cancel_event.is_set():
                    break

                async def run_one(step_id: str) -> None:
                    row = step_rows[step_id]
                    # Checkpoint recovery: never re-run already succeeded steps!
                    if row.get("status") == "succeeded":
                        return
                    if cancel_event.is_set():
                        updated = self.store.update_step(
                            user_id, row["id"], {"status": "cancelled", "finished_at": _utc_iso()}
                        )
                        step_rows[step_id] = updated
                        self._emit(user_id, run_id, "step_cancelled", {"step_key": step_id}, step_id=row["id"])
                        return

                    step = by_id[step_id]
                    unmet = [
                        dep for dep in step.depends_on
                        if step_rows[dep].get("status") != "succeeded"
                    ]
                    if unmet:
                        err = "Dependencies did not complete: " + ", ".join(unmet)
                        updated = self.store.update_step(
                            user_id,
                            row["id"],
                            {"status": "skipped", "error_text": err, "finished_at": _utc_iso()},
                        )
                        step_rows[step_id] = updated
                        self._emit(
                            user_id, run_id, "step_skipped",
                            {"step_key": step_id, "error": err}, step_id=row["id"],
                        )
                        return

                    dep_outputs = {dep: step_rows[dep].get("output_json", {}) for dep in step.depends_on}
                    async with semaphore:
                        if cancel_event.is_set():
                            updated = self.store.update_step(
                                user_id, row["id"], {"status": "cancelled", "finished_at": _utc_iso()}
                            )
                            step_rows[step_id] = updated
                            return

                        step_rows[step_id] = self.store.update_step(
                            user_id, row["id"], {"status": "running", "started_at": _utc_iso(), "error_text": None}
                        )
                        self._emit(
                            user_id, run_id, "step_started",
                            {"step_key": step_id, "agent": step.agent, "action": step.action},
                            step_id=row["id"],
                        )
                        outcome = await execute_single_step(step, dep_outputs, approved_steps=approved_set)
                        db_status = _STATUS_TO_DB.get(outcome["status"], "failed")
                        step_rows[step_id] = self.store.update_step(
                            user_id,
                            row["id"],
                            {
                                "status": db_status,
                                "output_json": outcome.get("result", {}),
                                "error_text": outcome.get("error"),
                                "finished_at": _utc_iso(),
                            },
                        )
                        self._emit(
                            user_id, run_id, f"step_{db_status}",
                            {
                                "step_key": step_id,
                                "status": db_status,
                                "error": outcome.get("error"),
                            },
                            step_id=row["id"],
                        )

                await asyncio.gather(*(run_one(step_id) for step_id in batch))

            if cancel_event.is_set():
                self._mark_remaining_cancelled(user_id, run_id, step_rows)
                self.store.update_run(user_id, run_id, {"status": "cancelled"})
                self._emit(user_id, run_id, "run_cancelled", {"run_id": run_id})
                return

            succeeded = sum(1 for r in step_rows.values() if r.get("status") == "succeeded")
            waiting = any(r.get("status") == "waiting_approval" for r in step_rows.values())
            failed = any(r.get("status") == "failed" for r in step_rows.values())

            if succeeded == len(step_rows):
                final_status = "completed"
            elif waiting:
                final_status = "waiting_approval"
            elif succeeded > 0:
                final_status = "partial"
            elif failed:
                final_status = "failed"
            else:
                final_status = "partial"

            self.store.update_run(
                user_id,
                run_id,
                {
                    "status": final_status,
                    "result_json": {
                        "completed_steps": succeeded,
                        "total_steps": len(step_rows),
                        "progress_percent": round(100 * succeeded / max(1, len(step_rows))),
                    },
                },
            )
            self._emit(
                user_id, run_id, f"run_{final_status}",
                {"status": final_status, "completed_steps": succeeded, "total_steps": len(step_rows)},
            )
        except asyncio.CancelledError:
            self._mark_remaining_cancelled(user_id, run_id, step_rows)
            self.store.update_run(user_id, run_id, {"status": "cancelled"})
            self._emit(user_id, run_id, "run_cancelled", {"run_id": run_id})
        finally:
            self._active_tasks.pop(run_id, None)
            self._cancel_flags.pop(run_id, None)

    def _mark_remaining_cancelled(self, user_id: str, run_id: str, step_rows: Dict[str, dict]) -> None:
        for step_key, row in list(step_rows.items()):
            if row.get("status") in {"pending", "ready", "running"}:
                step_rows[step_key] = self.store.update_step(
                    user_id, row["id"], {"status": "cancelled", "finished_at": _utc_iso()}
                )

    async def cancel_run(self, user_id: str, run_id: str) -> Dict[str, Any]:
        run = self.store.get_run(user_id, run_id)
        if not run:
            raise LookupError("Task run not found")
        flag = self._cancel_flags.get(run_id)
        if flag:
            flag.set()
        task = self._active_tasks.get(run_id)
        if task and not task.done():
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        # Always ensure queued/unstarted runs cancelled before entering _execute_loop are marked cancelled
        latest = self.store.get_run(user_id, run_id)
        if latest and latest["status"] not in {"completed", "cancelled"}:
            steps = {s["step_key"]: s for s in self.store.list_steps(user_id, run_id)}
            self._mark_remaining_cancelled(user_id, run_id, steps)
            self.store.update_run(user_id, run_id, {"status": "cancelled"})
            self._emit(user_id, run_id, "run_cancelled", {"run_id": run_id})
        self._active_tasks.pop(run_id, None)
        self._cancel_flags.pop(run_id, None)
        return self.get_run_snapshot(user_id, run_id)

    async def recover_run(
        self,
        user_id: str,
        run_id: str,
        approved_steps: Optional[Iterable[str]] = None,
    ) -> Dict[str, Any]:
        """Resume a failed, cancelled, partial, or approval-paused run from its last succeeded checkpoint."""
        run = self.store.get_run(user_id, run_id)
        if not run:
            raise LookupError("Task run not found")
        if run_id in self._active_tasks and not self._active_tasks[run_id].done():
            raise RuntimeError("Task run is already executing")

        steps_list = self.store.list_steps(user_id, run_id)
        step_rows: Dict[str, dict] = {}
        reused = 0
        reset = 0
        for row in steps_list:
            if row.get("status") == "succeeded":
                step_rows[row["step_key"]] = row
                reused += 1
            else:
                step_rows[row["step_key"]] = self.store.update_step(
                    user_id,
                    row["id"],
                    {"status": "pending", "error_text": None, "finished_at": None},
                )
                reset += 1

        self.store.update_run(user_id, run_id, {"status": "queued"})
        self._emit(
            user_id, run_id, "run_recovered",
            {"reused_succeeded_steps": reused, "reset_steps": reset},
        )
        self._launch_background(user_id, run_id, run["plan_json"], step_rows, set(approved_steps or ()))
        return self.get_run_snapshot(user_id, run_id)

    async def wait_for_run(self, run_id: str, timeout: float = 30.0) -> None:
        task = self._active_tasks.get(run_id)
        if task:
            await asyncio.wait_for(asyncio.shield(task), timeout=timeout)

    def get_run_snapshot(self, user_id: str, run_id: str) -> Dict[str, Any]:
        run = self.store.get_run(user_id, run_id)
        if not run:
            raise LookupError("Task run not found")
        steps = self.store.list_steps(user_id, run_id)
        events = self.store.list_events(user_id, run_id)
        succeeded = sum(1 for s in steps if s.get("status") == "succeeded")
        total = len(steps)
        return {
            "run": run,
            "steps": steps,
            "events": events,
            "progress_percent": round(100 * succeeded / max(1, total)),
            "completed_steps": succeeded,
            "total_steps": total,
        }

    async def stream_events(self, user_id: str, run_id: str) -> AsyncIterator[dict]:
        """Yield existing events and live updates until the run pauses or finishes."""
        snapshot = self.get_run_snapshot(user_id, run_id)
        for ev in snapshot["events"]:
            yield ev
        if snapshot["run"]["status"] in _TERMINAL_RUN_STATUSES and run_id not in self._active_tasks:
            return

        queue: asyncio.Queue = asyncio.Queue()
        self._subscribers.setdefault(run_id, []).append(queue)
        try:
            while True:
                try:
                    ev = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield ev
                    if ev.get("event_type") in {
                        "run_completed", "run_failed", "run_cancelled", "run_partial", "run_waiting_approval"
                    }:
                        break
                except asyncio.TimeoutError:
                    current = self.store.get_run(user_id, run_id)
                    if not current or current["status"] in _TERMINAL_RUN_STATUSES:
                        break
                    yield {"event_type": "heartbeat", "payload": {"status": current["status"]}}
        finally:
            subs = self._subscribers.get(run_id, [])
            if queue in subs:
                subs.remove(queue)
