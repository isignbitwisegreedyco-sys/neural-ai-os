import json
import os
import sys
import unittest
from unittest.mock import patch

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(TESTS_DIR)
for p in (BACKEND_DIR, TESTS_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

from test_public_security import _asgi_request


class AiAgentAndPublicFixesTests(unittest.TestCase):
    def test_zero_key_agent_executes_job_scout_url_inspect_and_referrers_without_sqlite(self):
        with patch.dict(
            os.environ,
            {
                "SUPABASE_URL": "https://demo.supabase.co",
                "SUPABASE_ANON_KEY": "anon-public-key",
                "VERCEL": "1",
            },
            clear=False,
        ):
            import main

            mock_hunt = {
                "jobs": [
                    {
                        "id": "hunt-1",
                        "title": "Backend Engineer",
                        "company": "Razorpay",
                        "location": "Bengaluru, India",
                        "source": "Company Portal (Greenhouse)",
                        "source_url": "https://boards.greenhouse.io/razorpay/jobs/1",
                        "status": "ready_to_send",
                        "match_score": 92,
                        "freshness_label": "Fresh · 4h ago",
                        "posted_ts": 1797500000,
                        "details": {
                            "source": "Company Portal (Greenhouse)",
                            "matched_skills": ["Python", "FastAPI"],
                            "application_email": {
                                "recipient_email": "",
                                "subject": "Application: Backend Engineer at Razorpay",
                                "body": "Hi Razorpay Hiring Team...",
                            },
                            "referral_leads": [{"name": "Razorpay Insider"}],
                            "referral_drafts": [{"referrer_name": "Razorpay Insider", "body": "Hi..."}],
                        },
                    }
                ],
                "total_discovered": 1,
                "sources_scanned": ["Razorpay (Greenhouse)"],
                "evidence": {"skills": ["Python", "FastAPI"]},
            }

            with patch("agents.career_ai_agent.run_public_job_hunt", return_value=mock_hunt):
                status, body, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={
                        "message": "Find Python FastAPI jobs at Razorpay",
                        "profile": {
                            "candidate_name": "Ankush Sharma",
                            "target_role": "Backend Engineer",
                            "skills_summary": "Python, FastAPI, React",
                            "resume_text": "Built Python FastAPI APIs and React frontends.",
                        },
                    },
                )
            self.assertEqual(status, 200, body)
            self.assertIn("Razorpay", body["reply"])
            self.assertEqual(len(body["actions"]["add_jobs"]), 1)
            self.assertTrue(any(t["tool"] == "job_scout" for t in body["tool_trace"]))

            fake_page = {
                "final_url": "https://boards.greenhouse.io/stripe/jobs/999",
                "page_title": "Senior Backend Engineer — Stripe",
                "cleanText": "Requirements: Python, FastAPI, PostgreSQL, Kubernetes, distributed systems.",
                "fields": [],
                "links": [],
                "hasPassword": False,
                "hasCaptcha": False,
            }
            with patch("agents.career_ai_agent.inspect_public_url", return_value=fake_page):
                status2, body2, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={
                        "message": "Inspect https://boards.greenhouse.io/stripe/jobs/999 and check missing skills",
                        "profile": {
                            "candidate_name": "Ankush Sharma",
                            "skills_summary": "Python, FastAPI, React",
                            "resume_text": "Built Python FastAPI microservices at scale.",
                        },
                    },
                )
            self.assertEqual(status2, 200, body2)
            self.assertTrue(any(t["tool"] == "url_inspector" for t in body2["tool_trace"]))
            self.assertIn("Kubernetes", body2["reply"])
            self.assertEqual(len(body2["actions"]["add_jobs"]), 1)

            status_ssrf, body_ssrf, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/agent",
                json_body={"message": "Inspect http://169.254.169.254/latest/meta-data/"},
            )
            self.assertEqual(status_ssrf, 200, body_ssrf)
            self.assertIn("blocked", json.dumps(body_ssrf).lower())

            with patch(
                "agents.career_ai_agent.find_company_referrers",
                return_value=[{"company": "Figma", "name": "Dev at Figma", "email": "", "profile_or_post_url": "https://linkedin.com/in/dev", "reason": "Alumni match"}],
            ):
                status_ref, body_ref, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={
                        "message": "Find referrals at Figma for Backend Engineer",
                        "profile": {"candidate_name": "Ankush Sharma", "college": "IIT Kanpur", "skills_summary": "Python"},
                    },
                )
            self.assertEqual(status_ref, 200, body_ref)
            self.assertTrue(any(t["tool"] == "referrer_finder" for t in body_ref["tool_trace"]))
            self.assertIn("Figma", body_ref["reply"])

    def test_ephemeral_groq_and_gemini_keys_ground_responses_and_never_leak(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            with patch("agents.career_ai_agent._call_groq_chat", return_value={"model": "llama-3.3-70b-versatile", "reply": "Custom Groq tailored advice for Razorpay."}):
                status, body, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={
                        "message": "How should I pitch my distributed system project to Razorpay?",
                        "groq_api_key": "gsk_ephemeral_secret_123",
                        "profile": {"candidate_name": "Ankush", "resume_text": "Built distributed system in Python."},
                    },
                )
            self.assertEqual(status, 200, body)
            self.assertIn("Groq", body["provider"])
            self.assertIn("Razorpay", body["reply"])
            self.assertNotIn("gsk_ephemeral_secret_123", json.dumps(body))

            with patch("agents.career_ai_agent._call_gemini_chat", return_value={"model": "gemini-2.5-flash", "reply": "Gemini 2.5 Flash resume bullet upgrade."}):
                status_g, body_g, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={
                        "message": "Rewrite my resume bullet for impact.",
                        "gemini_api_key": "AIza_ephemeral_secret_456",
                        "profile": {"candidate_name": "Ankush", "resume_text": "Built FastAPI service."},
                    },
                )
            self.assertEqual(status_g, 200, body_g)
            self.assertIn("Gemini", body_g["provider"])
            self.assertNotIn("AIza_ephemeral_secret_456", json.dumps(body_g))

    def test_tailor_job_and_public_send_work_statelessly(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            st, bd, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/tailor-job",
                json_body={
                    "title": "Staff Backend Engineer",
                    "company": "Swiggy",
                    "location": "Bengaluru",
                    "snippet": "Needs Python, FastAPI, PostgreSQL, Redis, Kubernetes, microservices.",
                    "profile": {
                        "candidate_name": "Ankush Sharma",
                        "skills_summary": "Python, FastAPI, PostgreSQL",
                        "resume_text": "Built a distributed task orchestrator reducing latency by 45% in Python and FastAPI.",
                    },
                },
            )
            self.assertEqual(st, 200, bd)
            self.assertIn("Python", bd["matched_skills"])
            self.assertIn("Kubernetes", bd["missing_skills"])
            self.assertTrue(len(bd["tailored_bullets"]) >= 2)
            self.assertIn("Swiggy", bd["cover_letter"])
            self.assertTrue(len(bd["interview_questions"]) >= 3)

            st_block, _, _ = _asgi_request(
                main.app,
                "POST",
                "/api/jobs/public-send",
                json_body={"to_email": "hr@acme.com", "subject": "Hi", "body": "Body", "confirm_level3": False},
            )
            self.assertEqual(st_block, 403)

            st_ok, bd_ok, _ = _asgi_request(
                main.app,
                "POST",
                "/api/jobs/public-send",
                json_body={"to_email": "hr@acme.com", "subject": "Hi", "body": "Body", "confirm_level3": True},
            )
            self.assertEqual(st_ok, 200, bd_ok)
            self.assertFalse(bd_ok["sent"])
            self.assertIn("mail.google.com", bd_ok["compose_url"])

    def test_page_copilot_summarizes_loaded_page_and_tailor_fetches_full_jd_for_role_match(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            copilot_msg = (
                "Answer this question using the loaded webpage (https://httpbin.org/forms/post — httpbin.org/forms/post): "
                "Summarize the form fields on this page\n"
                "Detected Form Fields (3): custname [text], custtel [tel], custemail [email]\n\n"
                "Webpage content:\nCustomer name Telephone E-mail address Pizza Size Delivery instructions"
            )
            st_cp, bd_cp, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/agent",
                json_body={"message": copilot_msg, "profile": {"candidate_name": "Ankush", "skills_summary": "Python"}},
            )
            self.assertEqual(st_cp, 200, bd_cp)
            self.assertTrue(any(t["tool"] == "page_copilot" for t in bd_cp["tool_trace"]))
            self.assertFalse(any(t["tool"] == "url_inspector" for t in bd_cp["tool_trace"]))
            self.assertEqual(bd_cp["actions"], {})
            self.assertIn("custname [text]", bd_cp["reply"])
            self.assertNotIn("Match Score", bd_cp["reply"])

            full_jd = {
                "final_url": "https://boards.greenhouse.io/razorpay/jobs/123",
                "page_title": "Lead Software Development Engineer — Razorpay",
                "cleanText": "Requirements: Python, FastAPI, PostgreSQL, Kubernetes, Redis, Docker, distributed microservices.",
                "fields": [],
                "links": [],
                "hasPassword": False,
                "hasCaptcha": False,
            }
            role_match_snippet = (
                "Role match (software, engineer). Company: Razorpay. "
                + ("Razorpay builds fintech payments infrastructure for merchants across India. " * 4)
            )
            self.assertGreater(len(role_match_snippet), 200)
            with patch("main.inspect_public_url", return_value=full_jd):
                st_tailor, bd_tailor, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/tailor-job",
                    json_body={
                        "title": "Lead Software Development Engineer",
                        "company": "Razorpay",
                        "location": "Bengaluru, India",
                        "snippet": role_match_snippet,
                        "source_url": "https://boards.greenhouse.io/razorpay/jobs/123",
                        "profile": {
                            "candidate_name": "Ankush Sharma",
                            "skills_summary": "Python, FastAPI, PostgreSQL",
                            "resume_text": "Engineered Python FastAPI microservices backed by PostgreSQL.",
                        },
                    },
                )
            self.assertEqual(st_tailor, 200, bd_tailor)
            self.assertIn("Python", bd_tailor["matched_skills"])
            self.assertIn("Kubernetes", bd_tailor["missing_skills"])

    def test_inspect_public_url_enriches_sparse_greenhouse_spa_with_boards_api(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            from agents import career_ai_agent

            class _FakeResp:
                status = 200

                def __enter__(self):
                    return self

                def __exit__(self, *args):
                    return False

                def read(self):
                    return json.dumps({
                        "title": "Backend Engineer, Payments",
                        "content": "<p>Requirements: Go, Python, PostgreSQL, Kubernetes, Kafka.</p>",
                    }).encode("utf-8")

            sparse_page = {
                "final_url": "https://stripe.com/jobs/search?gh_jid=7292520",
                "page_title": "Stripe Careers",
                "cleanText": "Stripe Jobs Loading...",
                "fields": [],
                "links": [],
                "hasPassword": False,
                "hasCaptcha": False,
            }
            with patch("agents.career_ai_agent.validate_public_http_url", side_effect=lambda u: u), \
                 patch("agents.career_ai_agent._fallback_http_browse", return_value=sparse_page), \
                 patch.object(career_ai_agent._SAFE_OPENER, "open", return_value=_FakeResp()) as mock_open:
                page = career_ai_agent.inspect_public_url("https://stripe.com/jobs/search?gh_jid=7292520")
            self.assertIn("PostgreSQL", page["cleanText"])
            self.assertIn("Kubernetes", page["cleanText"])
            self.assertEqual(page["page_title"], "Backend Engineer, Payments")
            called_req = mock_open.call_args[0][0]
            self.assertIn("boards-api.greenhouse.io/v1/boards/stripe/jobs/7292520", called_req.full_url)

    def test_portal_mode_bots_generate_workday_naukri_and_linkedin_kits(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            prof = {
                "candidate_name": "Ankush Sharma",
                "target_role": "Backend Engineer",
                "target_location": "Bengaluru, India",
                "college": "IIT Kanpur",
                "availability": "Immediate",
                "work_authorization": "India citizen, open to remote/visa",
                "skills_summary": "Python, FastAPI, PostgreSQL, Docker",
                "resume_text": "Built distributed FastAPI services backed by PostgreSQL and Docker.",
            }

            st_wd, bd_wd, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/agent",
                json_body={"message": "Help me fill Workday form at Cisco", "portal_mode": "workday", "profile": prof},
            )
            self.assertEqual(st_wd, 200, bd_wd)
            self.assertTrue(any(t["tool"] == "workday_kit" for t in bd_wd["tool_trace"]))
            self.assertEqual(bd_wd["actions"]["portal_kit"]["portal"], "workday")
            self.assertTrue(len(bd_wd["actions"]["portal_kit"]["screening_qa"]) >= 2)
            self.assertIn("myworkdayjobs.com", json.dumps(bd_wd["actions"]["portal_kit"]["search_links"]))

            st_nk, bd_nk, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/agent",
                json_body={"message": "Optimize Naukri profile and message recruiter", "portal_mode": "naukri", "profile": prof},
            )
            self.assertEqual(st_nk, 200, bd_nk)
            self.assertTrue(any(t["tool"] == "naukri_kit" for t in bd_nk["tool_trace"]))
            nk_kit = bd_nk["actions"]["portal_kit"]
            self.assertEqual(nk_kit["portal"], "naukri")
            self.assertIn("Python", nk_kit["headline"])
            self.assertIn("Recruiter", json.dumps(nk_kit) if "recruiter_dm" in nk_kit else "")
            self.assertTrue(len(nk_kit["search_links"]) >= 2)

            with patch("agents.career_ai_agent.find_company_referrers", return_value=[]):
                st_li, bd_li, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={"message": "Draft LinkedIn connection note for Stripe", "portal_mode": "linkedin", "profile": prof},
                )
            self.assertEqual(st_li, 200, bd_li)
            self.assertTrue(any(t["tool"] == "linkedin_kit" for t in bd_li["tool_trace"]))
            li_kit = bd_li["actions"]["portal_kit"]
            self.assertEqual(li_kit["portal"], "linkedin")
            self.assertLessEqual(len(li_kit["connection_note"]), 300)
            self.assertIn("Stripe", li_kit["connection_note"])
            self.assertIn("linkedin.com", json.dumps(li_kit["search_links"]))

            # Empty profile fails gracefully with honest grounded copy
            st_empty, bd_empty, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/agent",
                json_body={"message": "Build Naukri kit", "portal_mode": "naukri", "profile": {}},
            )
            self.assertEqual(st_empty, 200, bd_empty)
            self.assertEqual(bd_empty["actions"]["portal_kit"]["portal"], "naukri")

    def test_connect_organization_autopilot_detects_ats_and_prepares_all_portal_kits(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            mock_gh_jobs = [
                {
                    "title": "Senior Backend Engineer",
                    "company": "Stripe",
                    "location": "Bengaluru / Remote",
                    "source": "Company Portal (Greenhouse)",
                    "source_url": "https://boards.greenhouse.io/stripe/jobs/777",
                    "snippet": "Build distributed Python, FastAPI, PostgreSQL, Docker APIs.",
                    "contact_email": "",
                    "posted_at": "2026-12-17T18:00:00Z",
                    "posted_ts": 1797530400.0,
                    "freshness_label": "Fresh · Just now",
                }
            ]
            with patch("agents.career_ai_agent.fetch_greenhouse_jobs", return_value=mock_gh_jobs), \
                 patch("agents.career_ai_agent.fetch_lever_jobs", return_value=[]), \
                 patch("agents.career_ai_agent.fetch_ashby_jobs", return_value=[]), \
                 patch(
                     "agents.career_ai_agent.find_company_referrers",
                     return_value=[{"company": "Stripe", "name": "Priya at Stripe", "email": "", "profile_or_post_url": "https://linkedin.com/in/priya", "reason": "IIT Alumni"}],
                 ):
                st, body, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/connect-organization",
                    json_body={
                        "organization": "Stripe",
                        "target_role": "Backend Engineer",
                        "target_location": "India & Remote",
                        "profile": {
                            "candidate_name": "Ankush Sharma",
                            "skills_summary": "Python, FastAPI, PostgreSQL",
                            "college": "IIT Kanpur",
                            "resume_text": "Built distributed Python FastAPI services.",
                        },
                    },
                )
            self.assertEqual(st, 200, body)
            self.assertEqual(body["organization"], "Stripe")
            self.assertEqual(body["resolved_provider"], "greenhouse")
            self.assertEqual(body["live_jobs_count"], 1)
            self.assertEqual(len(body["jobs"]), 1)
            self.assertIn("application_email", body["jobs"][0]["details"])
            self.assertIn("workday", body["portal_kits"])
            self.assertIn("naukri", body["portal_kits"])
            self.assertIn("linkedin", body["portal_kits"])
            self.assertIn("myworkdayjobs.com", body["portal_links"]["workday"])
            self.assertIn("linkedin.com", body["portal_links"]["linkedin_people"])

    def test_score_resume_ats_evaluates_sections_metrics_and_jd_keywords(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            strong_resume = (
                "Ankush Sharma\n"
                "ankush.sharma@gmail.com | +91 9876543210 | linkedin.com/in/ankush | github.com/ankush\n\n"
                "Summary\nBackend engineer building scalable APIs in India.\n\n"
                "Experience\n"
                "- Built distributed microservices in Python, FastAPI, and PostgreSQL reducing p95 latency by 42% for 50000 users.\n"
                "- Shipped Dockerized async workers handling 120k daily events.\n\n"
                "Projects\n"
                "- Designed an AI resume matcher with React and SQL.\n\n"
                "Skills\nPython, FastAPI, PostgreSQL, Docker, React, SQL\n\n"
                "Education\nB.Tech Computer Science, IIT Kanpur (2024)\n"
            )
            st, body, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/score-resume",
                json_body={
                    "resume_text": strong_resume,
                    "target_role": "Backend Engineer",
                    "job_description": "Seeking Backend Engineer with Python, FastAPI, PostgreSQL, Docker, and Kubernetes experience.",
                    "profile": {"candidate_name": "Ankush Sharma", "candidate_email": "ankush.sharma@gmail.com"},
                },
            )
            self.assertEqual(st, 200, body)
            self.assertGreaterEqual(body["overall_score"], 75)
            self.assertEqual(body["subscores"]["contact"]["score"], 15)
            self.assertIn("Python", body["matched_keywords"])
            self.assertIn("FastAPI", body["matched_keywords"])
            self.assertIn("Kubernetes", body["missing_keywords"])
            self.assertTrue(len(body["improvements"]) >= 1)

            st_low, body_low, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/score-resume",
                json_body={"resume_text": "Hello I want a job", "target_role": "Backend Engineer"},
            )
            self.assertEqual(st_low, 200, body_low)
            self.assertLess(body_low["overall_score"], 45)

            st_chat, body_chat, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/agent",
                json_body={
                    "message": "Check my ATS score and audit my resume",
                    "profile": {"candidate_name": "Ankush Sharma", "resume_text": strong_resume, "target_role": "Backend Engineer"},
                },
            )
            self.assertEqual(st_chat, 200, body_chat)
            self.assertTrue(any(t["tool"] == "ats_scorer" for t in body_chat["tool_trace"]))
            self.assertIn("ATS", body_chat["reply"])

    def test_build_profile_from_resume_creates_ats_headings_and_matches_jobs(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "https://demo.supabase.co", "SUPABASE_ANON_KEY": "anon"}, clear=False):
            import main

            uploaded_resume = (
                "Ananya Verma\n"
                "ananya.verma@example.com | +91 9811122233 | linkedin.com/in/ananya-v | github.com/ananyav\n\n"
                "Summary\nBackend Software Engineer with 3+ years scaling Python and FastAPI microservices.\n\n"
                "Experience\n"
                "Senior Backend Engineer - FinGrid Labs (2023 - Present)\n"
                "- Built FastAPI & PostgreSQL payment webhooks reducing latency by 44% across 200k daily requests.\n"
                "- Containerized workers with Docker and Redis cutting deploy time by 35%.\n\n"
                "Projects\n"
                "Realtime Risk Engine (Python, FastAPI, Docker)\n"
                "- Designed streaming fraud checks with 99.9% uptime.\n\n"
                "Skills\nPython, FastAPI, PostgreSQL, Docker, Redis, React\n\n"
                "Education\nB.Tech Computer Science, NIT Trichy (2022)\n"
            )
            sample_jobs = [
                {
                    "id": "job-py",
                    "title": "Backend Engineer (Python/FastAPI)",
                    "company": "Razorpay",
                    "location": "Bengaluru, India",
                    "source_url": "https://boards.greenhouse.io/razorpaysoftwareprivatelimited/jobs/1",
                    "notes": "Requires Python, FastAPI, PostgreSQL, Redis, Docker, Kubernetes.",
                },
                {
                    "id": "job-ios",
                    "title": "Senior iOS Engineer",
                    "company": "MobileCo",
                    "location": "Mumbai, India",
                    "source_url": "https://example.com/ios",
                    "notes": "Requires Swift, UIKit, SwiftUI, Xcode, CoreData.",
                },
            ]

            st, body, _ = _asgi_request(
                main.app,
                "POST",
                "/api/ai/build-profile-from-resume",
                json_body={
                    "resume_text": uploaded_resume,
                    "target_role": "Backend Engineer",
                    "available_jobs": sample_jobs,
                    "discover_live_jobs": False,
                },
            )
            self.assertEqual(st, 200, body)
            self.assertEqual(body["built_profile"]["candidate_name"], "Ananya Verma")
            self.assertEqual(body["built_profile"]["candidate_email"], "ananya.verma@example.com")
            self.assertEqual(body["built_profile"]["portfolio_url"], "")
            self.assertEqual(body["built_profile"]["graduation_year"], "2022")
            self.assertIn("Python", body["built_profile"]["skills"])
            self.assertIn("FastAPI", body["built_profile"]["skills"])
            self.assertIn("SUMMARY", body["compiled_ats_resume"])
            self.assertIn("EXPERIENCE", body["compiled_ats_resume"])
            self.assertIn("EDUCATION", body["compiled_ats_resume"])
            self.assertTrue(len(body["ats_builder_draft"]["experience"]) >= 1)
            self.assertGreaterEqual(body["ats_audit"]["overall_score"], 68)
            self.assertEqual(len(body["matched_jobs"]), 2)
            self.assertEqual(body["matched_jobs"][0]["company"], "Razorpay")
            self.assertIn("Python", body["matched_jobs"][0]["matched_skills"])
            self.assertIn("application_email", body["matched_jobs"][0]["details"])

            with patch(
                "agents.career_ai_agent.run_public_job_hunt",
                return_value={"jobs": sample_jobs, "sources_scanned": ["MockBoard"]},
            ):
                st_chat, body_chat, _ = _asgi_request(
                    main.app,
                    "POST",
                    "/api/ai/agent",
                    json_body={
                        "message": "Build my profile from my uploaded resume, structure under ATS headings, and match available jobs",
                        "profile": {
                            "resume_text": uploaded_resume,
                            "target_role": "Backend Engineer",
                        },
                        "jobs": sample_jobs,
                    },
                )
            self.assertEqual(st_chat, 200, body_chat)
            self.assertTrue(any(t["tool"] == "profile_builder" for t in body_chat["tool_trace"]))
            self.assertIn("built_profile", body_chat["actions"])
            self.assertIn("ats_builder_draft", body_chat["actions"])
            self.assertIn("ats_audit", body_chat["actions"])
            self.assertTrue(len(body_chat["actions"].get("add_jobs") or []) >= 1)

    def test_jobicy_ashby_hunt_and_naukri_city_slug_cleanliness(self):
        from agents.career_ai_agent import build_portal_bot_kit
        from agents.discovery_sources import run_public_job_hunt

        kit = build_portal_bot_kit(
            "naukri",
            {"target_role": "Backend Engineer", "target_location": "India & Worldwide / Remote"},
        )
        naukri_url = kit["search_links"][0]["url"]
        self.assertIn("naukri.com/backend-engineer-jobs-in-india", naukri_url)
        self.assertNotIn("worldwide", naukri_url)

        ashby_board = [{"company": "Notion", "provider": "ashby", "slug": "notion"}]
        mock_jobs = [
            {
                "title": "Software Engineer, Platform",
                "company": "Notion",
                "location": "Remote",
                "source": "Company Portal (Ashby)",
                "source_url": "https://jobs.ashbyhq.com/notion/123",
                "snippet": "Python Distributed Systems",
                "posted_at": "",
                "posted_ts": 0.0,
                "freshness_label": "Fresh · 1d ago",
            }
        ]
        with patch("agents.discovery_sources.fetch_ashby_jobs", return_value=mock_jobs):
            res = run_public_job_hunt(
                target_role="Software Engineer",
                boards=ashby_board,
                include_public_apis=False,
                include_referrers=False,
                max_results=5,
            )
        self.assertIn("Notion (Ashby)", res["sources_scanned"])
        self.assertEqual(len(res["jobs"]), 1)
        self.assertEqual(res["jobs"][0]["source_url"], "https://jobs.ashbyhq.com/notion/123")


if __name__ == "__main__":
    unittest.main()
