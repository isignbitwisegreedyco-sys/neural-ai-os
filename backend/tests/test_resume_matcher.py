"""TDD tests for resume evidence matching, scam filtering, email extraction, and tailored drafting."""
import unittest

from agents.resume_matcher import (
    build_tailored_application_email,
    build_tailored_referral_message,
    extract_public_emails,
    is_scam_or_spam,
    parse_resume_evidence,
    sanitize_http_url,
    score_opportunity,
)


class ResumeMatcherTests(unittest.TestCase):
    def test_parse_resume_evidence_extracts_skills_highlights_and_college(self):
        resume_text = (
            "Ankush Kushwaha\n"
            "Associate Consultant at Policybazaar.ae (Mar 2026 - Oct 2026)\n"
            "Built Medicare Health Insurance UAE with React.js, TypeScript, and Python FastAPI.\n"
            "Managed DHA, DoH, and MOHRE regulatory insurance workflows.\n"
            "Education: MCA, Uttaranchal University\n"
        )
        ev = parse_resume_evidence(resume_text, skills=["SQL"])
        self.assertIn("SQL", ev["skills"])
        self.assertIn("React", ev["skills"])
        self.assertIn("TypeScript", ev["skills"])
        self.assertIn("Python", ev["skills"])
        self.assertIn("FastAPI", ev["skills"])
        self.assertTrue(len(ev["highlights"]) >= 1)
        self.assertIn("Uttaranchal University", ev["college"])

    def test_parse_resume_evidence_handles_empty_resume_without_inventing(self):
        ev = parse_resume_evidence("", skills=["Product Analytics"])
        self.assertEqual(ev["skills"], ["Product Analytics"])
        self.assertEqual(ev["highlights"], [])
        self.assertEqual(ev["college"], "")

    def test_scam_filter_flags_fee_requests_and_allows_real_jobs(self):
        flagged, reason = is_scam_or_spam(
            "Data Entry Remote", "QuickCash", "Pay registration fee of Rs 1500 before onboarding."
        )
        self.assertTrue(flagged)
        self.assertTrue(len(reason) > 0)

        clean, _ = is_scam_or_spam(
            "Product Analyst", "Razorpay", "SQL, Python, experiment analysis in Bengaluru. Apply on Lever."
        )
        self.assertFalse(clean)

    def test_extract_public_emails_filters_placeholders_and_images(self):
        text = (
            "Hiring Product Analyst in Bangalore! Send resume to hiring@swiggy.in or "
            "careers.team@razorpay.com. Ignore noreply@linkedin.com, user@example.com, icon@2x.png."
        )
        emails = extract_public_emails(text)
        self.assertEqual(emails, ["hiring@swiggy.in", "careers.team@razorpay.com"])

    def test_score_opportunity_prioritizes_india_when_enabled_and_keeps_global_remote(self):
        candidate = {
            "candidate_name": "Ankush",
            "target_role": "Product Analyst",
            "target_location": "India",
            "skills": ["SQL", "Python", "React"],
        }
        evidence = parse_resume_evidence("Built analytics dashboards in Python and SQL.", ["SQL", "Python"])
        blr_job = {
            "title": "Product Analyst",
            "company": "Swiggy",
            "location": "Bengaluru, India",
            "source": "Employee Post",
            "snippet": "Looking for Product Analyst skilled in SQL and Python.",
        }
        remote_global_job = {
            "title": "Product Analyst",
            "company": "Linear",
            "location": "Remote (Worldwide)",
            "source": "Official Portal",
            "snippet": "Remote Product Analyst with SQL and Python.",
        }
        scored_in = score_opportunity(blr_job, candidate, evidence, india_priority=True)
        scored_gl = score_opportunity(remote_global_job, candidate, evidence, india_priority=True)

        self.assertGreaterEqual(scored_in["match_score"], 85)
        self.assertEqual(scored_in["eligibility"], "strong_fit")
        self.assertGreater(scored_in["match_score"], scored_gl["match_score"])
        self.assertGreaterEqual(scored_gl["match_score"], 75)
        self.assertIn("SQL", scored_in["matched_skills"])

    def test_tailored_application_and_referral_emails_use_real_evidence_only(self):
        candidate = {
            "candidate_name": "Riya Verma",
            "candidate_email": "riya@example.org",
            "availability": "Immediate",
            "work_authorization": "India authorized / Open to relocation",
        }
        evidence = parse_resume_evidence(
            "Software Engineer with Python, FastAPI, and Postgres experience. Built payment webhook worker.",
            skills=["Python", "FastAPI"],
        )
        job = {
            "title": "Backend Engineer",
            "company": "Razorpay",
            "location": "Bengaluru, India",
            "source": "Employee Post",
            "source_url": "https://jobs.lever.co/razorpay/123",
            "contact_email": "eng-hiring@razorpay.com",
            "snippet": "Email resume to eng-hiring@razorpay.com",
        }
        app_draft = build_tailored_application_email(job, candidate, evidence)
        self.assertEqual(app_draft["recipient_email"], "eng-hiring@razorpay.com")
        self.assertEqual(app_draft["channel"], "email")
        self.assertIn("Backend Engineer", app_draft["subject"])
        self.assertIn("Python", app_draft["body"])
        self.assertIn("https://jobs.lever.co/razorpay/123", app_draft["body"])

        referrer_no_email = {
            "name": "Arjun Mehta",
            "role": "Staff Engineer at Razorpay",
            "email": "",
            "profile_or_post_url": "https://www.linkedin.com/posts/arjun-mehta-123",
            "reason": "Posted referral offer for engineering roles",
        }
        ref_draft = build_tailored_referral_message(job, referrer_no_email, candidate, evidence)
        self.assertEqual(ref_draft["channel"], "linkedin_note")
        self.assertEqual(ref_draft["referrer_email"], "")
        self.assertIn("Arjun", ref_draft["body"])
        self.assertIn("Razorpay", ref_draft["body"])
        self.assertIn("Backend Engineer", ref_draft["body"])

    def test_short_skills_require_word_boundaries_in_scoring(self):
        candidate = {"target_role": "Operations", "target_location": "India", "skills": ["AI", "Go", "CSS", "Git"]}
        evidence = parse_resume_evidence("", skills=["AI", "Go", "CSS", "Git"])
        job = {
            "title": "Operations Specialist",
            "company": "Acme",
            "location": "Bengaluru",
            "snippet": "Email details available in good category access digital portal.",
        }
        scored = score_opportunity(job, candidate, evidence, india_priority=True)
        self.assertEqual(scored["matched_skills"], [])

    def test_parse_resume_evidence_skips_extraction_error_and_contact_headers(self):
        err_ev = parse_resume_evidence("[File saved, but automatic text extraction returned: encrypted pdf]")
        self.assertEqual(err_ev["highlights"], [])

        header_resume = (
            "ankush@example.org | +91 9876543210 | linkedin.com/in/ankush-kushwaha | Bengaluru, India\n"
            "Led partner onboarding and reduced turnaround time by 35 percent across regional teams."
        )
        ev = parse_resume_evidence(header_resume)
        self.assertEqual(len(ev["highlights"]), 1)
        self.assertIn("Led partner onboarding", ev["highlights"][0])

    def test_sanitize_http_url_rejects_unsafe_schemes(self):
        self.assertEqual(sanitize_http_url("javascript:alert(1)"), "")
        self.assertEqual(sanitize_http_url("data:text/html,<script>"), "")
        self.assertEqual(sanitize_http_url("https://jobs.lever.co/razorpay/1"), "https://jobs.lever.co/razorpay/1")


if __name__ == "__main__":
    unittest.main()
