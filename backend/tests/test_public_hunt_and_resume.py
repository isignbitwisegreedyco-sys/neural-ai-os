import json
import os
import sys
import time
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


class PublicHuntAndResumeTests(unittest.TestCase):
    def test_extract_structured_profile_from_resume(self):
        from agents.resume_matcher import extract_structured_profile_from_resume

        resume_text = """
Ankush Kushwaha
+91 9876543210 | ankush.sharma@example.org | Bengaluru, India
https://linkedin.com/in/ankush-kushwaha | https://github.com/ankushdev | https://ankush.dev
IIT Kanpur - B.Tech Computer Science, 2024
Experience: 2 years building Python, FastAPI, React, TypeScript, and PostgreSQL APIs.
Built a distributed task orchestrator reducing latency by 45% across 10k daily runs.
"""
        parsed = extract_structured_profile_from_resume(resume_text)
        self.assertEqual(parsed["candidate_name"], "Ankush Kushwaha")
        self.assertEqual(parsed["candidate_email"], "ankush.sharma@example.org")
        self.assertIn("9876543210", parsed["phone"])
        self.assertEqual(parsed["linkedin_url"], "https://linkedin.com/in/ankush-kushwaha")
        self.assertEqual(parsed["github_url"], "https://github.com/ankushdev")
        self.assertEqual(parsed["portfolio_url"], "https://ankush.dev")
        self.assertIn("IIT Kanpur", parsed["college"])
        self.assertIn("B.Tech", parsed["degree"])
        self.assertEqual(parsed["graduation_year"], "2024")
        self.assertIn("Python", parsed["skills"])
        self.assertIn("FastAPI", parsed["skills"])
        self.assertTrue(len(parsed["cover_pitch"]) > 20)

    def test_greenhouse_and_lever_preserve_freshness_and_sort_newest_first(self):
        from agents import discovery_sources as ds

        fresh_iso = (datetime.now(timezone.utc) - timedelta(hours=3)).isoformat()
        stale_iso = (datetime.now(timezone.utc) - timedelta(days=45)).isoformat()
        gh_payload = {
            "jobs": [
                {
                    "title": "Software Engineer (Older)",
                    "location": {"name": "Bengaluru, India"},
                    "absolute_url": "https://boards.greenhouse.io/acme/jobs/1",
                    "updated_at": stale_iso,
                    "content": "&lt;div&gt;Python backend service&lt;/div&gt;",
                },
                {
                    "title": "Software Engineer (Fresh)",
                    "location": {"name": "Bengaluru, India"},
                    "absolute_url": "https://boards.greenhouse.io/acme/jobs/2",
                    "updated_at": fresh_iso,
                    "content": "&lt;p&gt;Python FastAPI service&lt;/p&gt;",
                },
            ]
        }

        class FakeResp:
            def __init__(self, body):
                self.status = 200
                self._body = json.dumps(body).encode("utf-8")

            def read(self):
                return self._body

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        with patch("urllib.request.urlopen", return_value=FakeResp(gh_payload)):
            gh_jobs = ds.fetch_greenhouse_jobs("acme", role_filter="Software Engineer", limit=5)

        self.assertEqual(len(gh_jobs), 2)
        self.assertEqual(gh_jobs[0]["title"], "Software Engineer (Fresh)")
        self.assertIn("ago", gh_jobs[0]["freshness_label"].lower())

        fresh_ms = int((time.time() - 3600) * 1000)
        stale_ms = int((time.time() - 86400 * 30) * 1000)
        lever_payload = [
            {
                "text": "Backend Engineer (Older)",
                "categories": {"location": "Remote"},
                "hostedUrl": "https://jobs.lever.co/acme/1",
                "createdAt": stale_ms,
                "descriptionPlain": "Python APIs",
            },
            {
                "text": "Backend Engineer (Fresh)",
                "categories": {"location": "India"},
                "hostedUrl": "https://jobs.lever.co/acme/2",
                "createdAt": fresh_ms,
                "descriptionPlain": "Python FastAPI APIs",
            },
        ]
        with patch("urllib.request.urlopen", return_value=FakeResp(lever_payload)):
            lever_jobs = ds.fetch_lever_jobs("acme", role_filter="Backend Engineer", limit=5)

        self.assertEqual(len(lever_jobs), 2)
        self.assertEqual(lever_jobs[0]["title"], "Backend Engineer (Fresh)")
        self.assertGreater(lever_jobs[0]["posted_ts"], lever_jobs[1]["posted_ts"])

    def test_run_public_job_hunt_prioritizes_fresh_filters_scams_and_builds_drafts(self):
        from agents.discovery_sources import run_public_job_hunt

        now_iso = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
        res = run_public_job_hunt(
            target_role="Backend Engineer",
            target_location="Bengaluru, India",
            india_priority=True,
            candidate_name="Ankush",
            candidate_email="ankush@example.org",
            skills=["Python", "FastAPI", "React"],
            resume_text="Built FastAPI microservices in Python and React dashboards.",
            boards=[],
            include_public_apis=False,
            include_referrers=False,
            seed_jobs=[
                {
                    "title": "Data Entry Registration Fee Job",
                    "company": "ScamCo",
                    "location": "India",
                    "source": "Unknown",
                    "source_url": "https://scam.example/1",
                    "snippet": "Pay Rs 500 registration fee before onboarding",
                    "posted_at": now_iso,
                },
                {
                    "title": "Senior Backend Engineer",
                    "company": "Razorpay",
                    "location": "Bengaluru, India",
                    "source": "Greenhouse ATS",
                    "source_url": "https://boards.greenhouse.io/razorpay/jobs/123",
                    "snippet": "Hiring Python FastAPI Backend Engineer in Bengaluru. Email jobs@razorpay.com",
                    "posted_at": now_iso,
                },
            ],
        )
        self.assertEqual(len(res["jobs"]), 1)
        job = res["jobs"][0]
        self.assertEqual(job["company"], "Razorpay")
        self.assertEqual(job["status"], "ready_to_send")
        self.assertIn("application_email", job["details"])
        self.assertEqual(job["details"]["application_email"]["recipient_email"], "jobs@razorpay.com")
        self.assertTrue(len(job["details"]["referral_drafts"]) >= 1)
        self.assertIn("hours" in job["freshness_label"].lower() or "h ago" in job["freshness_label"].lower() or "just now" in job["freshness_label"].lower(), {True})

    def test_public_hunt_and_parse_resume_endpoints_work_without_sqlite_in_cloud_mode(self):
        import main
        from tests.test_public_security import _asgi_request

        boundary = "----resumetest999"
        resume_txt = b"Priya Sharma\n+91 9988776655 | priya@example.org\nhttps://github.com/priyasharma\nNIT Trichy B.Tech 2023\nSkills: Python, React, TypeScript, SQL\nBuilt analytics pipeline saving 12 hours weekly."
        multipart = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="priya_resume.txt"\r\n'
            f"Content-Type: text/plain\r\n\r\n"
        ).encode("utf-8") + resume_txt + f"\r\n--{boundary}--\r\n".encode("utf-8")

        with patch.dict(
            os.environ,
            {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"},
            clear=False,
        ), patch.object(main, "get_db", side_effect=RuntimeError("must not touch sqlite")):
            s_parse, body_parse, _ = _asgi_request(
                main.app,
                "POST",
                "/api/jobs/parse-resume",
                raw_body=multipart,
                content_type=f"multipart/form-data; boundary={boundary}",
            )
            self.assertEqual(s_parse, 200, body_parse)
            self.assertEqual(body_parse["parsed"]["candidate_email"], "priya@example.org")
            self.assertEqual(body_parse["parsed"]["github_url"], "https://github.com/priyasharma")
            self.assertIn("React", body_parse["parsed"]["skills"])

            s_hunt, body_hunt, _ = _asgi_request(
                main.app,
                "POST",
                "/api/jobs/public-hunt",
                json_body={
                    "target_role": "Frontend Engineer",
                    "target_location": "Bengaluru, India",
                    "candidate_name": "Priya Sharma",
                    "candidate_email": "priya@example.org",
                    "skills": ["React", "TypeScript"],
                    "include_public_apis": False,
                    "include_referrers": False,
                    "boards": [],
                    "seed_jobs": [
                        {
                            "title": "Frontend Engineer",
                            "company": "Groww",
                            "location": "Bengaluru, India",
                            "source": "Greenhouse ATS",
                            "source_url": "https://boards.greenhouse.io/groww/jobs/99",
                            "snippet": "React and TypeScript fintech UI",
                        }
                    ],
                },
            )
            self.assertEqual(s_hunt, 200, body_hunt)
            self.assertEqual(len(body_hunt["jobs"]), 1)
            self.assertEqual(body_hunt["jobs"][0]["company"], "Groww")
            self.assertTrue(body_hunt["jobs"][0]["details"]["application_email"]["subject"])


if __name__ == "__main__":
    unittest.main()
