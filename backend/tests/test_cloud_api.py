"""Integration tests for cloud persistence, tenant isolation, durable runs, and executable Job Hunter endpoints."""
import asyncio
import unittest
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException

import main as api_main
from agents.durable_runner import DurableTaskRunner, InMemoryTaskRunStore


class FakeCloudDataStore:
    """In-memory tenant-isolated substitute for Supabase CloudDataStore in API tests."""

    def __init__(self):
        self.tables = {
            "profiles": {},
            "conversations": {},
            "messages": {},
            "memories": {},
            "job_applications": {},
            "knowledge_items": {},
            "task_runs": {},
            "task_steps": {},
            "activity_events": {},
        }

    def authenticate(self, token: str):
        if token == "valid-token-user-a":
            return {"id": "user-a", "email": "a@example.invalid"}
        if token == "valid-token-user-b":
            return {"id": "user-b", "email": "b@example.invalid"}
        raise PermissionError("Invalid or expired access token")

    def get_profile(self, user_id: str):
        return self.tables["profiles"].get(user_id)

    def upsert_profile(self, user_id: str, values: dict):
        row = {"user_id": user_id, **values, "updated_at": datetime.now(timezone.utc).isoformat()}
        self.tables["profiles"][user_id] = row
        return row

    def upsert_memory(self, user_id: str, category: str, memory_key: str, memory_value, source_ref=None, confidence=None):
        for row in self.tables["memories"].values():
            if row["user_id"] == user_id and row["category"] == category and row["memory_key"] == memory_key:
                row["memory_value"] = memory_value
                return row
        return self.insert_owned(
            "memories",
            user_id,
            {"category": category, "memory_key": memory_key, "memory_value": memory_value, "source_ref": source_ref, "confidence": confidence},
        )

    def insert_owned(self, table: str, user_id: str, values: dict):
        row = {"id": str(uuid.uuid4()), "user_id": user_id, "created_at": datetime.now(timezone.utc).isoformat(), **values}
        self.tables[table][row["id"]] = row
        return dict(row)

    def list_owned(self, table: str, user_id: str, limit: int = 100, order_by: str = "created_at", desc: bool = True, filters=None):
        rows = [dict(r) for r in self.tables[table].values() if r["user_id"] == user_id]
        for k, v in (filters or {}).items():
            rows = [r for r in rows if r.get(k) == v]
        rows.sort(key=lambda r: r.get(order_by, ""), reverse=desc)
        return rows[:limit]

    def get_owned(self, table: str, user_id: str, row_id: str):
        row = self.tables[table].get(row_id)
        if not row or row["user_id"] != user_id:
            return None
        return dict(row)

    def update_owned(self, table: str, user_id: str, row_id: str, values: dict):
        row = self.tables[table].get(row_id)
        if not row or row["user_id"] != user_id:
            raise LookupError("Not found")
        row.update(values)
        return dict(row)

    def delete_owned(self, table: str, user_id: str, row_id: str):
        row = self.tables[table].get(row_id)
        if row and row["user_id"] == user_id:
            del self.tables[table][row_id]


class CloudApiTests(unittest.TestCase):
    def setUp(self):
        self.fake_data = FakeCloudDataStore()
        self.fake_runner = DurableTaskRunner(InMemoryTaskRunStore())
        api_main._cloud_data_store = self.fake_data
        api_main._durable_runner_instance = self.fake_runner
        self.auth_a = "Bearer valid-token-user-a"
        self.auth_b = "Bearer valid-token-user-b"

    def tearDown(self):
        api_main._cloud_data_store = None
        api_main._durable_runner_instance = None

    def test_requires_supabase_bearer_token(self):
        with self.assertRaises(HTTPException) as ctx:
            api_main.cloud_get_profile(authorization="")
        self.assertEqual(ctx.exception.status_code, 401)

        with self.assertRaises(HTTPException) as ctx_bad:
            api_main.cloud_get_profile(authorization="Bearer invalid-token")
        self.assertEqual(ctx_bad.exception.status_code, 401)

    def test_cloud_persistence_crud_and_tenant_isolation(self):
        # Profile
        saved = api_main.cloud_put_profile(
            api_main.CloudProfileUpdateRequest(
                display_name="Alex",
                profile_json={"target_role": "Product Manager", "target_location": "Global"},
            ),
            authorization=self.auth_a,
        )
        self.assertEqual(saved["profile"]["display_name"], "Alex")
        self.assertEqual(api_main.cloud_get_profile(authorization=self.auth_a)["profile"]["display_name"], "Alex")
        self.assertIsNone(api_main.cloud_get_profile(authorization=self.auth_b)["profile"])

        # Conversations & messages
        conv = api_main.cloud_create_conversation(
            api_main.CloudConversationCreateRequest(title="Career Hunt"),
            authorization=self.auth_a,
        )["conversation"]
        msg = api_main.cloud_create_message(
            conv["id"],
            api_main.CloudMessageCreateRequest(role="user", content="Find remote PM roles"),
            authorization=self.auth_a,
        )["message"]
        self.assertEqual(msg["content"], "Find remote PM roles")
        # User B cannot read User A's conversation
        with self.assertRaises(HTTPException) as ctx:
            api_main.cloud_list_messages(conv["id"], authorization=self.auth_b, limit=50)
        self.assertEqual(ctx.exception.status_code, 404)

        # Memory
        mem = api_main.cloud_upsert_memory(
            api_main.CloudMemoryCreateRequest(category="career", memory_key="visa", memory_value="remote_ok"),
            authorization=self.auth_a,
        )["memory"]
        self.assertEqual(len(api_main.cloud_list_memory(authorization=self.auth_a, limit=50)["memories"]), 1)
        self.assertTrue(api_main.cloud_delete_memory(mem["id"], authorization=self.auth_a)["deleted"])

        # Jobs
        job = api_main.cloud_create_job(
            api_main.CloudJobCreateRequest(title="Staff PM", company="Acme Corp", location="Remote"),
            authorization=self.auth_a,
        )["job"]
        patched = api_main.cloud_update_job(
            job["id"],
            api_main.CloudJobUpdateRequest(status="applied"),
            authorization=self.auth_a,
        )["job"]
        self.assertEqual(patched["status"], "applied")
        with self.assertRaises(HTTPException) as ctx_del:
            api_main.cloud_delete_job(job["id"], authorization=self.auth_b)
        self.assertEqual(ctx_del.exception.status_code, 404)

        # Knowledge
        kn = api_main.cloud_create_knowledge(
            api_main.CloudKnowledgeCreateRequest(title="Resume Notes", content_text="Led global launch"),
            authorization=self.auth_a,
        )["knowledge"]
        self.assertEqual(len(api_main.cloud_list_knowledge(authorization=self.auth_a, limit=50)["knowledge"]), 1)
        self.assertTrue(api_main.cloud_delete_knowledge(kn["id"], authorization=self.auth_a)["deleted"])

    def test_executable_global_job_hunter_and_durable_run_endpoints(self):
        async def run_flow():
            body = await api_main.execute_global_job_hunter(
                api_main.JobPlanExecuteRequest(
                    target_role="Backend Engineer",
                    target_location="Any location",
                    candidate_name="Alex",
                    skills=["Python", "FastAPI"],
                    offline_mode=True,
                    seed_jobs=[
                        {"title": "Backend Engineer", "company": "Acme Cloud", "location": "Remote", "source_url": "/jobs/1", "snippet": "Python FastAPI"}
                    ],
                ),
                authorization=self.auth_a,
            )
            self.assertTrue(body["execution_started"])
            run_id = body["run"]["id"]

            # Tenant isolation on durable runs
            with self.assertRaises(HTTPException) as ctx:
                api_main.get_durable_agent_run(run_id, authorization=self.auth_b)
            self.assertEqual(ctx.exception.status_code, 404)

            snap = api_main.get_durable_agent_run(run_id, authorization=self.auth_a)
            self.assertEqual(snap["run"]["id"], run_id)

            cancelled = await api_main.cancel_durable_agent_run(run_id, authorization=self.auth_a)
            self.assertIn(cancelled["run"]["status"], {"cancelled", "waiting_approval", "completed", "partial"})

        asyncio.run(run_flow())


if __name__ == "__main__":
    unittest.main()
