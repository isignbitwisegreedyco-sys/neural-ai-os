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
            "documents": {},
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

    def test_execute_autoloads_cloud_resume_imports_run_and_enforces_ready_send_gate(self):
        self.fake_data.upsert_profile(
            "user-a",
            {
                "display_name": "Ankush",
                "profile_json": {
                    "candidate_email": "ankush@example.org",
                    "skills_summary": "Python, SQL",
                    "college": "Uttaranchal University",
                    "followed_companies": "Razorpay",
                },
            },
        )
        self.fake_data.insert_owned(
            "documents",
            "user-a",
            {
                "filename": "Ankush_Resume.pdf",
                "object_key": "user-a/resume.pdf",
                "content_type": "application/pdf",
                "size_bytes": 1234,
                "extracted_text": "Associate Consultant with Python, SQL, and React experience.",
                "document_type": "resume",
                "is_resume": True,
            },
        )

        async def run_flow():
            body = await api_main.execute_global_job_hunter(
                api_main.JobPlanExecuteRequest(
                    target_role="Product Analyst",
                    target_location="India",
                    india_priority=True,
                    offline_mode=True,
                    seed_jobs=[
                        {
                            "title": "Product Analyst",
                            "company": "Razorpay",
                            "location": "Bengaluru, India",
                            "source": "Followed Company Portal (Lever)",
                            "source_url": "https://jobs.lever.co/razorpay/pa-1",
                            "contact_email": "jobs@razorpay.com",
                            "snippet": "Product Analyst skilled in Python and SQL.",
                        }
                    ],
                ),
                authorization=self.auth_a,
            )
            run_id = body["run"]["id"]
            await self.fake_runner.wait_for_run(run_id)
            snap = api_main.get_durable_agent_run(run_id, authorization=self.auth_a)
            load_step = next(s for s in snap["steps"] if s["step_key"] == "load_candidate")
            self.assertIn("Associate Consultant", load_step["output_json"]["resume_text"])
            self.assertTrue(load_step["output_json"]["india_priority"])

            imported = api_main.import_job_run_results(run_id, authorization=self.auth_a)
            self.assertEqual(imported["imported_count"], 1)
            job_row = imported["jobs"][0]
            self.assertEqual(job_row["status"], "ready_to_send")
            self.assertEqual(job_row["details"]["application_email"]["recipient_email"], "jobs@razorpay.com")

            # Tenant isolation on import
            with self.assertRaises(HTTPException) as ctx_iso:
                api_main.import_job_run_results(run_id, authorization=self.auth_b)
            self.assertEqual(ctx_iso.exception.status_code, 404)

            # Ready-send without Level 3 confirmation must fail closed with 403
            with self.assertRaises(HTTPException) as ctx_l3:
                api_main.ready_send_email(
                    api_main.ReadySendRequest(
                        to_email="jobs@razorpay.com",
                        subject="Application",
                        body="Hello",
                        confirm_level3=False,
                        job_id=job_row["id"],
                    ),
                    authorization=self.auth_a,
                )
            self.assertEqual(ctx_l3.exception.status_code, 403)

            # Confirmed ready-send without credentials returns compose fallback honestly
            res = api_main.ready_send_email(
                api_main.ReadySendRequest(
                    to_email="jobs@razorpay.com",
                    subject="Application",
                    body="Hello",
                    confirm_level3=True,
                    job_id=job_row["id"],
                ),
                authorization=self.auth_a,
            )
            self.assertFalse(res["sent"])
            self.assertEqual(res["status"], "compose_fallback")
            self.assertIn("mail.google.com", res["compose_url"])

        asyncio.run(run_flow())

    def test_stateless_draft_pair_and_cloud_chat(self):
        self.fake_data.insert_owned(
            "documents",
            "user-a",
            {
                "filename": "Resume.pdf",
                "object_key": "user-a/r.pdf",
                "content_type": "application/pdf",
                "size_bytes": 500,
                "extracted_text": "Backend Developer skilled in Python and FastAPI.",
                "document_type": "resume",
                "is_resume": True,
            },
        )
        pair = api_main.generate_stateless_draft_pair(
            api_main.DraftPairRequest(
                title="Backend Engineer",
                company="Swiggy",
                location="Bengaluru, India",
                source_url="https://boards.greenhouse.io/swiggy/1",
                contact_email="hiring@swiggy.in",
                find_referrers=False,
            ),
            authorization=self.auth_a,
        )
        self.assertEqual(pair["application_email"]["recipient_email"], "hiring@swiggy.in")
        self.assertIn("Python", pair["application_email"]["body"])

        conv = api_main.cloud_create_conversation(
            api_main.CloudConversationCreateRequest(title="Career"),
            authorization=self.auth_a,
        )["conversation"]
        chat_res = api_main.cloud_chat(
            api_main.CloudChatRequest(
                conversation_id=conv["id"],
                message="Summarize my resume skills",
                thinking_mode="fast",
            ),
            authorization=self.auth_a,
        )
        self.assertEqual(chat_res["persistence"], "supabase")
        self.assertEqual(chat_res["user_message"]["content"], "Summarize my resume skills")
        self.assertTrue(len(chat_res["assistant_message"]["content"]) > 0)

    def test_local_execute_saves_ready_to_send_details_in_isolated_sqlite(self):
        import tempfile
        import os
        import database as db_mod

        orig_db = db_mod.DB_PATH
        with tempfile.TemporaryDirectory() as tmp:
            db_mod.DB_PATH = os.path.join(tmp, "test_agent.db")
            try:
                db_mod.init_db()
                res = asyncio.run(
                    api_main.execute_local_job_hunter(
                        api_main.JobPlanExecuteRequest(
                            target_role="Product Analyst",
                            target_location="India",
                            india_priority=True,
                            offline_mode=True,
                            skills=["SQL", "Python"],
                            resume_text="Product Analyst skilled in SQL and Python.",
                            seed_jobs=[
                                {
                                    "title": "Product Analyst",
                                    "company": "Swiggy",
                                    "location": "Bengaluru, India",
                                    "source": "Employee Post",
                                    "source_url": "https://www.linkedin.com/posts/swiggy-pa",
                                    "contact_email": "hiring@swiggy.in",
                                    "snippet": "Product Analyst SQL Python hiring@swiggy.in",
                                }
                            ],
                        )
                    )
                )
                self.assertEqual(res["imported_count"], 1)
                jobs = api_main.get_jobs()["jobs"]
                self.assertEqual(len(jobs), 1)
                self.assertEqual(jobs[0]["status"], "ready_to_send")
                self.assertEqual(jobs[0]["details"]["application_email"]["recipient_email"], "hiring@swiggy.in")
                self.assertGreaterEqual(jobs[0]["match_score"], 85)
            finally:
                db_mod.DB_PATH = orig_db

    def test_cloud_chat_isolates_local_sqlite_context(self):
        import os
        import tempfile
        from unittest.mock import patch
        import database as db_mod
        from agents import ollama_brain

        orig_db = db_mod.DB_PATH
        with tempfile.TemporaryDirectory() as tmp:
            db_mod.DB_PATH = os.path.join(tmp, "leak_test.db")
            try:
                db_mod.init_db()
                with db_mod.get_db() as conn:
                    conn.execute(
                        "INSERT INTO documents (filename, doc_type, file_path, char_count, extracted_text, is_resume, created_at) "
                        "VALUES ('secret.pdf', 'resume', '', 25, 'SECRET_LOCAL_RESUME_TOKEN', 1, '2026-01-01')"
                    )
                conv = api_main.cloud_create_conversation(
                    api_main.CloudConversationCreateRequest(title="Isolation"),
                    authorization=self.auth_a,
                )["conversation"]
                captured = {}

                def fake_ollama(user_message, skill_slug="", thinking_mode="deep", extra_context="", include_local_context=True):
                    captured["sys"] = ollama_brain._build_system_context(
                        skill_slug, thinking_mode, extra_context, include_local_context=include_local_context
                    )
                    return {"model": "mock", "reply": "Safe cloud reply"}

                with patch("agents.orchestrator.generate_ollama_reply", side_effect=fake_ollama):
                    api_main.cloud_chat(
                        api_main.CloudChatRequest(conversation_id=conv["id"], message="Hello", thinking_mode="fast"),
                        authorization=self.auth_a,
                    )
                self.assertNotIn("SECRET_LOCAL_RESUME_TOKEN", captured.get("sys", ""))
            finally:
                db_mod.DB_PATH = orig_db

    def test_ready_send_checks_auth_before_sending_and_handles_invalid_job_id_after_send(self):
        from unittest.mock import patch

        with patch("main.send_ready_email") as mock_send:
            with self.assertRaises(HTTPException) as ctx:
                api_main.ready_send_email(
                    api_main.ReadySendRequest(
                        to_email="jobs@razorpay.com",
                        subject="App",
                        body="Body",
                        confirm_level3=True,
                        job_id="123",
                    ),
                    authorization="Bearer invalid-token",
                )
            self.assertEqual(ctx.exception.status_code, 401)
            mock_send.assert_not_called()

        with patch("main.send_ready_email", return_value={"sent": True, "status": "sent_via_smtp", "to_email": "jobs@razorpay.com"}), \
             patch.object(self.fake_data, "update_owned", side_effect=Exception("invalid input syntax for type uuid")):
            res = api_main.ready_send_email(
                api_main.ReadySendRequest(
                    to_email="jobs@razorpay.com",
                    subject="App",
                    body="Body",
                    confirm_level3=True,
                    job_id="not-a-uuid",
                ),
                authorization=self.auth_a,
            )
            self.assertTrue(res["sent"])
            self.assertFalse(res["status_updated"])

    def test_sensitive_local_endpoints_require_auth_when_cloud_configured(self):
        import os
        from unittest.mock import patch

        with patch.dict(os.environ, {"SUPABASE_URL": "https://example.supabase.co"}):
            with self.assertRaises(HTTPException) as ctx_code:
                api_main.api_code_run(api_main.CodeRunRequest(code="print(1)"))
            self.assertIn(ctx_code.exception.status_code, {401, 403})

            with self.assertRaises(HTTPException) as ctx_evo:
                api_main.post_propose_evolution(api_main.EvolvePromptRequest(prompt="test feature"))
            self.assertIn(ctx_evo.exception.status_code, {401, 403})

            with self.assertRaises(HTTPException) as ctx_llm:
                api_main.update_llm_settings(api_main.LlmSettingsRequest(llm_mode="ollama"))
            self.assertIn(ctx_llm.exception.status_code, {401, 403})


if __name__ == "__main__":
    unittest.main()
