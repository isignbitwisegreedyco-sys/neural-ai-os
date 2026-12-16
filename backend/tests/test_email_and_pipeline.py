"""TDD tests for Level-3 email dispatch and paired Apply + Referral DAG pipeline."""
import asyncio
import json
import unittest
from unittest.mock import MagicMock, patch

from agents.email_sender import build_gmail_compose_url, send_ready_email
from agents.multi_agent_runtime import execute_plan
from agents.task_planner import build_job_search_plan, plan_to_dict


class EmailAndPipelineTests(unittest.TestCase):
    def test_gmail_compose_url_encodes_fields(self):
        url = build_gmail_compose_url(
            "hiring@razorpay.com",
            "Application: Analyst",
            "Hi team,\nResume attached.",
        )
        self.assertTrue(url.startswith("https://mail.google.com/mail/?view=cm&fs=1"))
        self.assertIn("to=hiring%40razorpay.com", url)
        self.assertIn("su=Application", url)

    def test_send_ready_email_requires_level3_confirmation(self):
        with self.assertRaises(PermissionError):
            send_ready_email(
                to_email="hiring@razorpay.com",
                subject="Application",
                body="Hello",
                confirm_level3=False,
            )

    def test_send_ready_email_returns_honest_compose_fallback_without_credentials(self):
        res = send_ready_email(
            to_email="hiring@razorpay.com",
            subject="Application",
            body="Hello",
            confirm_level3=True,
        )
        self.assertFalse(res["sent"])
        self.assertEqual(res["status"], "compose_fallback")
        self.assertIn("mail.google.com", res["compose_url"])

    def test_send_ready_email_uses_gmail_api_when_token_provided(self):
        fake_resp = MagicMock()
        fake_resp.status = 200
        fake_resp.read.return_value = json.dumps({"id": "msg-123"}).encode("utf-8")
        fake_resp.__enter__.return_value = fake_resp
        fake_resp.__exit__.return_value = False

        with patch("agents.email_sender.urllib.request.urlopen", return_value=fake_resp):
            res = send_ready_email(
                to_email="hiring@razorpay.com",
                subject="Application",
                body="Hello",
                confirm_level3=True,
                gmail_access_token="ya29.fake-token",
            )
        self.assertTrue(res["sent"])
        self.assertEqual(res["status"], "sent_via_gmail_api")
        self.assertEqual(res["message_id"], "msg-123")

    def test_send_ready_email_uses_smtp_when_app_password_provided(self):
        smtp_instance = MagicMock()
        smtp_ctx = MagicMock()
        smtp_ctx.__enter__.return_value = smtp_instance
        smtp_ctx.__exit__.return_value = False

        with patch("agents.email_sender.smtplib.SMTP_SSL", return_value=smtp_ctx):
            res = send_ready_email(
                to_email="hiring@razorpay.com",
                subject="Application",
                body="Hello",
                confirm_level3=True,
                smtp_email="me@gmail.com",
                smtp_password="app-password",
            )
        self.assertTrue(res["sent"])
        self.assertEqual(res["status"], "sent_via_smtp")
        smtp_instance.login.assert_called_once_with("me@gmail.com", "app-password")
        smtp_instance.send_message.assert_called_once()

    def test_india_priority_job_and_referral_pipeline_builds_paired_ready_to_send_drafts(self):
        plan = plan_to_dict(
            build_job_search_plan(
                target_role="Product Analyst",
                target_location="India",
                india_priority=True,
                followed_companies=["Razorpay"],
                college="Uttaranchal University",
            )
        )
        seed_jobs = [
            {
                "title": "Product Analyst",
                "company": "Razorpay",
                "location": "Bengaluru, India",
                "source": "Followed Company Portal (Lever)",
                "source_url": "https://jobs.lever.co/razorpay/pa-1",
                "contact_email": "careers@razorpay.com",
                "snippet": "Product Analyst skilled in SQL and Python in Bengaluru.",
            }
        ]
        seed_referrers = {
            "Razorpay": [
                {
                    "company": "Razorpay",
                    "name": "Ananya Rao",
                    "role": "Growth Analyst at Razorpay",
                    "email": "ananya@razorpay.in",
                    "email_verified_publicly": True,
                    "outreach_channel": "email",
                    "profile_or_post_url": "https://www.linkedin.com/posts/ananya-ref",
                    "reason": "Posted referral offer",
                    "priority": 1,
                }
            ]
        }
        for step in plan["steps"]:
            if step["step_id"] == "load_candidate":
                step["inputs"] = {
                    "candidate_name": "Ankush",
                    "candidate_email": "ankush@example.org",
                    "target_role": "Product Analyst",
                    "target_location": "India",
                    "india_priority": True,
                    "followed_companies": ["Razorpay"],
                    "college": "Uttaranchal University",
                    "skills": ["SQL", "Python"],
                    "resume_text": "Built payment analytics pipelines with Python and SQL. Education: MCA, Uttaranchal University.",
                }
            elif step["step_id"] in {"discover_primary", "discover_hidden"}:
                step["inputs"]["seed_jobs"] = seed_jobs
            elif step["step_id"] == "market_research":
                step["inputs"]["offline_mode"] = True
            elif step["step_id"] == "company_research":
                step["inputs"]["offline_mode"] = True
            elif step["step_id"] == "referral_research":
                step["inputs"]["seed_referrers"] = seed_referrers

        result = asyncio.run(execute_plan(plan))
        self.assertEqual(result["status"], "waiting_approval")
        drafts = result["steps"]["prepare_drafts"]["result"]["drafts"]
        self.assertEqual(len(drafts), 1)
        pair = drafts[0]
        self.assertEqual(pair["company"], "Razorpay")
        self.assertEqual(pair["application_email"]["recipient_email"], "careers@razorpay.com")
        self.assertIn("SQL", pair["application_email"]["body"])
        self.assertEqual(len(pair["referral_drafts"]), 1)
        self.assertEqual(pair["referral_drafts"][0]["referrer_name"], "Ananya Rao")
        self.assertEqual(pair["referral_drafts"][0]["referrer_email"], "ananya@razorpay.in")


if __name__ == "__main__":
    unittest.main()
