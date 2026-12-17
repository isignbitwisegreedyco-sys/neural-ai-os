import asyncio
import importlib
import json
import os
import sys
import unittest
from unittest.mock import patch


def _asgi_request(app, method: str, path: str, json_body=None, headers=None, raw_body=None, content_type=None):
    raw_headers = []
    body = raw_body if raw_body is not None else b""
    if json_body is not None:
        body = json.dumps(json_body).encode("utf-8")
        raw_headers.append((b"content-type", b"application/json"))
    elif content_type:
        raw_headers.append((b"content-type", content_type.encode("latin-1")))
    for k, v in (headers or {}).items():
        raw_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))

    status_code = 500
    resp_headers = {}
    resp_chunks = []

    async def receive():
        nonlocal body
        chunk, body = body, b""
        return {"type": "http.request", "body": chunk, "more_body": False}

    async def send(msg):
        nonlocal status_code
        if msg["type"] == "http.response.start":
            status_code = msg["status"]
            resp_headers.update({k.decode("latin-1").lower(): v.decode("latin-1") for k, v in msg.get("headers", [])})
        elif msg["type"] == "http.response.body":
            resp_chunks.append(msg.get("body", b""))

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "path": path,
        "raw_path": path.encode("ascii"),
        "query_string": b"",
        "headers": raw_headers,
        "scheme": "http",
        "server": ("testserver", 80),
    }
    asyncio.run(app(scope, receive, send))
    raw_text = b"".join(resp_chunks).decode("utf-8", errors="replace")
    parsed = json.loads(raw_text) if raw_text.lstrip().startswith(("{", "[")) else raw_text
    return status_code, parsed, resp_headers


class PublicBrowserSecurityTests(unittest.TestCase):
    def test_validate_public_http_url_rejects_ssrf_targets(self):
        from agents.browser_agent import validate_public_http_url

        self.assertEqual(
            validate_public_http_url("https://example.com/careers"),
            "https://example.com/careers",
        )
        blocked = [
            "http://127.0.0.1:8000/api/health",
            "http://localhost:3000",
            "http://0.0.0.0:8000/",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.1/admin",
            "http://172.16.0.5/internal",
            "http://192.168.1.1/router",
            "http://[::1]/secret",
            "http://metadata.google.internal/computeMetadata/v1/",
            "file:///etc/passwd",
            "ftp://example.com/file",
        ]
        for url in blocked:
            with self.subTest(url=url):
                with self.assertRaises(ValueError):
                    validate_public_http_url(url)

    def test_validate_public_http_url_rejects_dns_to_private_ip(self):
        from agents.browser_agent import validate_public_http_url

        fake_addrinfo = [(2, 1, 6, "", ("127.0.0.1", 0))]
        with patch("socket.getaddrinfo", return_value=fake_addrinfo):
            with self.assertRaises(ValueError):
                validate_public_http_url("https://rebind.example.com/jobs")

    def test_browser_agent_imports_and_falls_back_without_playwright(self):
        saved_pw = sys.modules.get("playwright")
        saved_pw_async = sys.modules.get("playwright.async_api")
        saved_ba = sys.modules.get("agents.browser_agent")
        try:
            sys.modules["playwright"] = None
            sys.modules["playwright.async_api"] = None
            if "agents.browser_agent" in sys.modules:
                del sys.modules["agents.browser_agent"]
            ba = importlib.import_module("agents.browser_agent")

            fake_fb = {
                "final_url": "https://example.com/jobs",
                "page_title": "Example Jobs",
                "cleanText": "Open roles",
                "fields": [],
                "links": [],
                "hasPassword": False,
                "hasCaptcha": False,
                "form_action": "",
                "form_method": "GET",
            }
            with patch.object(ba, "_fallback_http_browse", return_value=fake_fb), \
                 patch.object(ba, "get_db") as mock_db:
                mock_conn = mock_db.return_value.__enter__.return_value
                mock_conn.execute.return_value.lastrowid = 1
                result = asyncio.run(ba.browse_webpage("https://example.com/jobs"))
            self.assertEqual(result["engine"], "HTTP Form Inspector (Fallback)")
            self.assertEqual(result["page_title"], "Example Jobs")
        finally:
            for key, val in [
                ("playwright", saved_pw),
                ("playwright.async_api", saved_pw_async),
                ("agents.browser_agent", saved_ba),
            ]:
                if val is None:
                    sys.modules.pop(key, None)
                else:
                    sys.modules[key] = val


class PublicApiHardeningTests(unittest.TestCase):
    def setUp(self):
        import main

        self.main = main

    def req(self, method, path, json_body=None, headers=None, raw_body=None, content_type=None):
        return _asgi_request(
            self.main.app,
            method,
            path,
            json_body=json_body,
            headers=headers,
            raw_body=raw_body,
            content_type=content_type,
        )

    def test_cloud_mode_blocks_local_sqlite_routes_with_403_and_health_skips_sqlite(self):
        with patch.dict(
            os.environ,
            {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"},
            clear=False,
        ), patch.object(self.main, "get_db", side_effect=RuntimeError("health must not touch sqlite")):
            status, body, _ = self.req("GET", "/api/health")
            self.assertEqual(status, 200)
            self.assertEqual(body.get("status"), "online")
            self.assertEqual(body.get("mode"), "cloud")

            for method, path, payload in [
                ("GET", "/api/messages", None),
                ("POST", "/api/chat", {"message": "hi"}),
                ("GET", "/api/files", None),
                ("GET", "/api/local-files/folders", None),
                ("GET", "/api/jobs", None),
                ("POST", "/api/jobs/local-execute", {"target_role": "SDE"}),
                ("GET", "/api/memory", None),
                ("GET", "/api/skills", None),
                ("GET", "/api/knowledge", None),
                ("GET", "/api/logs", None),
                ("GET", "/api/tasks", None),
                ("GET", "/api/permissions", None),
            ]:
                with self.subTest(method=method, path=path):
                    r_status, r_body, _ = self.req(method, path, json_body=payload)
                    self.assertEqual(r_status, 403, f"{method} {path} returned {r_status}: {r_body}")

    def test_cloud_mode_browser_endpoints_require_bearer_auth(self):
        with patch.dict(
            os.environ,
            {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"},
            clear=False,
        ):
            s_search, _, _ = self.req("POST", "/api/browser/search", json_body={"query": "python jobs"})
            self.assertEqual(s_search, 401)
            s_browse, _, _ = self.req("POST", "/api/browser/browse", json_body={"url": "https://example.com"})
            self.assertEqual(s_browse, 401)

    def test_jobs_execute_runs_inline_when_vercel_env_set(self):
        from agents.durable_runner import DurableTaskRunner, InMemoryTaskRunStore

        runner = DurableTaskRunner(InMemoryTaskRunStore())
        fake_user = {"id": "11111111-2222-3333-4444-555555555555", "email": "u@example.com", "access_token": "tok"}
        fake_ctx = {
            "candidate_name": "Ankush",
            "candidate_email": "u@example.com",
            "target_role": "Software Engineer",
            "target_location": "Bengaluru, India",
            "india_priority": True,
            "followed_companies": ["Razorpay"],
            "college": "IIT",
            "skills": ["Python", "FastAPI"],
            "work_authorization": "India Authorized",
            "availability": "Immediate",
            "resume_text": "Built Python and FastAPI services.",
            "resume_filename": "cv.pdf",
        }
        with patch.dict(
            os.environ,
            {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon", "VERCEL": "1"},
            clear=False,
        ), patch.object(self.main, "_authenticated_cloud_data", return_value=(object(), fake_user)), \
             patch.object(self.main, "_get_durable_runner", return_value=runner), \
             patch.object(self.main, "_load_cloud_candidate_context", return_value=fake_ctx):
            status, body, _ = self.req(
                "POST",
                "/api/jobs/execute",
                headers={"Authorization": "Bearer tok"},
                json_body={
                    "target_role": "Software Engineer",
                    "target_location": "Bengaluru, India",
                    "offline_mode": True,
                    "seed_jobs": [
                        {
                            "title": "Software Engineer",
                            "company": "Razorpay",
                            "location": "Bengaluru, India",
                            "source": "Company Portal",
                            "source_url": "https://razorpay.com/jobs/1",
                            "snippet": "Python FastAPI backend",
                        }
                    ],
                },
            )
        self.assertEqual(status, 200, body)
        self.assertNotEqual(body["run"]["status"], "queued")
        self.assertIn(body["run"]["status"], {"waiting_approval", "completed", "partial"})

    def test_cloud_files_pass_user_access_token(self):
        uid = "11111111-2222-3333-4444-555555555555"
        calls = {}

        class FakeData:
            def authenticate(self, token):
                return {"id": uid, "email": "u@example.com", "access_token": token}

            def get_owned(self, table, user_id, record_id, access_token=None):
                calls["get_owned"] = access_token
                return {"id": record_id, "object_key": f"{uid}/abc/cv.txt"}

        class FakeObjects:
            def create_download_url(self, object_key, expires_seconds=300, access_token=None):
                calls["download"] = access_token
                return f"https://signed.example/{object_key}"

        class FakeServices:
            def __init__(self):
                self.config = type(
                    "Cfg",
                    (),
                    {
                        "storage_provider": "supabase",
                        "max_upload_bytes": 1024 * 1024,
                        "per_user_storage_bytes": 5 * 1024 * 1024,
                        "total_storage_budget_bytes": 50 * 1024 * 1024,
                    },
                )()
                self.data = FakeData()
                self.objects = FakeObjects()

            def list_documents(self, user_id, limit=100, access_token=None):
                calls["list"] = access_token
                return [{"id": "doc-1", "filename": "cv.txt"}]

            def upload_document(self, user_id, filename, content, content_type, document_type="context", is_resume=False, extracted_text="", access_token=None):
                calls["upload"] = access_token
                return {"id": "doc-1", "filename": filename}

            def delete_document(self, user_id, document_id, access_token=None):
                calls["delete"] = access_token
                return True

        fake_services = FakeServices()
        boundary = "----testboundary789"
        multipart_body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="cv.txt"\r\n'
            f"Content-Type: text/plain\r\n\r\n"
            f"Python FastAPI engineer\r\n"
            f"--{boundary}--\r\n"
        ).encode("utf-8")
        with patch.object(self.main, "_cloud_runtime", return_value=fake_services):
            s_list, _, _ = self.req("GET", "/api/cloud/files", headers={"Authorization": "Bearer jwt-xyz"})
            self.assertEqual(s_list, 200)
            s_up, up_body, _ = self.req(
                "POST",
                "/api/cloud/files/upload",
                headers={"Authorization": "Bearer jwt-xyz"},
                raw_body=multipart_body,
                content_type=f"multipart/form-data; boundary={boundary}",
            )
            self.assertEqual(s_up, 200, up_body)
            s_dl, _, _ = self.req("GET", "/api/cloud/files/doc-1/download", headers={"Authorization": "Bearer jwt-xyz"})
            self.assertEqual(s_dl, 200)
            s_del, _, _ = self.req("DELETE", "/api/cloud/files/doc-1", headers={"Authorization": "Bearer jwt-xyz"})
            self.assertEqual(s_del, 200)

        self.assertEqual(calls.get("list"), "jwt-xyz")
        self.assertEqual(calls.get("upload"), "jwt-xyz")
        self.assertEqual(calls.get("download"), "jwt-xyz")
        self.assertEqual(calls.get("delete"), "jwt-xyz")

    def test_cloud_chat_forwards_ephemeral_gemini_api_key(self):
        uid = "11111111-2222-3333-4444-555555555555"
        inserted_payloads = []
        captured_override = {}

        class FakeData:
            def get_owned(self, table, user_id, record_id):
                return {"id": record_id, "title": "Chat"}

            def get_profile(self, user_id):
                return {"display_name": "Ankush", "profile_json": {"target_role": "SDE"}}

            def list_owned(self, table, user_id, limit=25):
                return []

            def insert_owned(self, table, user_id, values):
                inserted_payloads.append(values)
                return {"id": "msg-1", **values}

        def fake_gemini(user_message, skill_slug="", thinking_mode="deep", extra_context="", include_local_context=True, api_key_override=""):
            captured_override["key"] = api_key_override
            captured_override["include_local_context"] = include_local_context
            return {"model": "gemini-2.5-flash", "reply": "Here are tailored roles."}

        with patch.object(self.main, "_authenticated_cloud_data", return_value=(FakeData(), {"id": uid, "email": "u@example.com", "access_token": "tok"})), \
             patch("agents.orchestrator.generate_gemini_reply", side_effect=fake_gemini):
            status, body, _ = self.req(
                "POST",
                "/api/cloud/chat",
                headers={"Authorization": "Bearer tok"},
                json_body={
                    "conversation_id": "conv-1",
                    "message": "Suggest top startups in Bengaluru",
                    "gemini_api_key": "AIza-ephemeral-user-key",
                },
            )
        self.assertEqual(status, 200, body)
        self.assertEqual(captured_override.get("key"), "AIza-ephemeral-user-key")
        self.assertFalse(captured_override.get("include_local_context"))
        self.assertIn("Gemini", body.get("provider", ""))
        for item in inserted_payloads:
            self.assertNotIn("AIza-ephemeral-user-key", str(item))

    def test_cloud_public_config_exposes_only_anon_and_url(self):
        with patch.dict(
            os.environ,
            {
                "SUPABASE_URL": "https://demo.supabase.co",
                "SUPABASE_ANON_KEY": "anon-public-key",
                "SUPABASE_SERVICE_ROLE_KEY": "super-secret-service-role",
                "R2_SECRET_ACCESS_KEY": "super-secret-r2",
            },
            clear=False,
        ):
            status, body, _ = self.req("GET", "/api/cloud/public-config")
            self.assertEqual(status, 200, body)
            self.assertTrue(body.get("configured"))
            self.assertEqual(body.get("supabase_url"), "https://demo.supabase.co")
            self.assertEqual(body.get("supabase_anon_key"), "anon-public-key")
            self.assertNotIn("super-secret-service-role", json.dumps(body))
            self.assertNotIn("super-secret-r2", json.dumps(body))


if __name__ == "__main__":
    unittest.main()
