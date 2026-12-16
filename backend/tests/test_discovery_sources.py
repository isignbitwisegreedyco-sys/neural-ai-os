"""TDD tests for official company portals, employee post discovery, and referral finder."""
import unittest

from agents.discovery_sources import (
    discover_company_portals,
    discover_employee_posts,
    find_company_referrers,
)


class DiscoverySourcesTests(unittest.TestCase):
    def test_discover_company_portals_queries_followed_ats_and_india_plus_global(self):
        queries_seen = []

        def fake_search(query, max_results=6):
            queries_seen.append(query)
            if "India" in query or "Bengaluru" in query or "naukri" in query.lower():
                return {
                    "results": [
                        {
                            "title": "Product Analyst at Razorpay - Lever",
                            "url": "https://jobs.lever.co/razorpay/pa-1",
                            "snippet": "Bengaluru, India. SQL & Python analytics. Contact hiring@razorpay.com",
                        },
                        {
                            "title": "Pay Fee Job",
                            "url": "https://spam.example.invalid/job",
                            "snippet": "Pay registration fee Rs 500 to apply.",
                        },
                    ]
                }
            return {
                "results": [
                    {
                        "title": "Product Analyst (Remote) at Linear",
                        "url": "https://boards.greenhouse.io/linear/jobs/99",
                        "snippet": "Remote worldwide role using SQL and Python.",
                    }
                ]
            }

        def fake_ats(slug, role_filter="", limit=8):
            if slug == "swiggy":
                return [
                    {
                        "title": "Associate Product Analyst",
                        "company": "Swiggy",
                        "location": "Bengaluru, India",
                        "source": "Followed Company Portal (Greenhouse)",
                        "source_url": "https://boards.greenhouse.io/swiggy/jobs/101",
                        "snippet": "Swiggy official careers posting in Bengaluru.",
                    }
                ]
            return []

        res = discover_company_portals(
            target_role="Product Analyst",
            target_location="India",
            india_priority=True,
            followed_companies=["Swiggy"],
            max_results=8,
            search_fn=fake_search,
            ats_fetcher=fake_ats,
        )
        urls = [o["source_url"] for o in res["opportunities"]]
        self.assertIn("https://boards.greenhouse.io/swiggy/jobs/101", urls)
        self.assertIn("https://jobs.lever.co/razorpay/pa-1", urls)
        self.assertIn("https://boards.greenhouse.io/linear/jobs/99", urls)
        self.assertNotIn("https://spam.example.invalid/job", urls)
        self.assertTrue(any("India" in q or "Bengaluru" in q for q in queries_seen))
        razorpay = next(o for o in res["opportunities"] if o["company"] == "Razorpay")
        self.assertEqual(razorpay["contact_email"], "hiring@razorpay.com")

    def test_discover_employee_posts_extracts_public_email_and_post_context(self):
        def fake_search(query, max_results=6):
            return {
                "results": [
                    {
                        "title": "Riya Sharma on LinkedIn: Hiring Backend Engineer at Zepto (Bengaluru)",
                        "url": "https://www.linkedin.com/posts/riya-sharma-zepto-123",
                        "snippet": "We are hiring a Backend Engineer (Python/FastAPI) in Bengaluru! Send resume to riya.hiring@zepto.example.in",
                    }
                ]
            }

        res = discover_employee_posts(
            target_role="Backend Engineer",
            target_location="India",
            india_priority=True,
            followed_companies=["Zepto"],
            search_fn=fake_search,
        )
        self.assertEqual(res["count"], 1)
        opp = res["opportunities"][0]
        self.assertEqual(opp["source"], "Employee Post")
        self.assertEqual(opp["contact_email"], "riya.hiring@zepto.example.in")
        self.assertIn("linkedin.com/posts", opp["source_url"])

    def test_find_company_referrers_excludes_hr_and_interns_and_prioritizes_referral_posts(self):
        def fake_search(query, max_results=6):
            if "happy to refer" in query or "#referral" in query:
                return {
                    "results": [
                        {
                            "title": "Ananya Rao | LinkedIn",
                            "url": "https://www.linkedin.com/posts/ananya-rao-razorpay-ref",
                            "snippet": "Happy to refer engineers at Razorpay! Email me at ananya.ref@razorpay.in with your resume.",
                        },
                        {
                            "title": "HR Recruiter | LinkedIn",
                            "url": "https://www.linkedin.com/posts/hr-recruiter-razorpay",
                            "snippet": "Talent Acquisition Specialist & HR Recruiter at Razorpay.",
                        },
                        {
                            "title": "Summer Intern | LinkedIn",
                            "url": "https://www.linkedin.com/posts/intern-razorpay",
                            "snippet": "Software Engineering Intern at Razorpay.",
                        },
                    ]
                }
            if "Uttaranchal University" in query:
                return {
                    "results": [
                        {
                            "title": "Karan Singh - Senior Engineer - Razorpay | LinkedIn",
                            "url": "https://www.linkedin.com/in/karan-singh-dev",
                            "snippet": "Senior Software Engineer at Razorpay. Uttaranchal University alum.",
                        }
                    ]
                }
            return {"results": []}

        leads = find_company_referrers(
            company="Razorpay",
            target_role="Backend Engineer",
            college="Uttaranchal University",
            max_results=4,
            search_fn=fake_search,
        )
        names = [l["name"] for l in leads]
        self.assertIn("Ananya Rao", names)
        self.assertIn("Karan Singh", names)
        self.assertFalse(any("HR" in n or "Intern" in n for n in names))
        self.assertEqual(leads[0]["name"], "Ananya Rao")
        self.assertEqual(leads[0]["email"], "ananya.ref@razorpay.in")
        self.assertEqual(leads[0]["outreach_channel"], "email")
        self.assertTrue(leads[0]["email_verified_publicly"])

        karan = next(l for l in leads if l["name"] == "Karan Singh")
        self.assertEqual(karan["email"], "")
        self.assertEqual(karan["outreach_channel"], "linkedin_note")
        self.assertFalse(karan["email_verified_publicly"])

    def test_broad_location_india_and_worldwide_is_not_quoted_verbatim(self):
        queries_seen = []

        def fake_search(query, max_results=6):
            queries_seen.append(query)
            return {"results": []}

        discover_employee_posts(
            target_role="Product Analyst",
            target_location="India & Worldwide / Remote",
            india_priority=True,
            search_fn=fake_search,
        )
        discover_company_portals(
            target_role="Product Analyst",
            target_location="India & Worldwide / Remote",
            india_priority=True,
            search_fn=fake_search,
            ats_fetcher=lambda *a, **k: [],
        )
        self.assertFalse(any('"India & Worldwide / Remote"' in q for q in queries_seen))


if __name__ == "__main__":
    unittest.main()
