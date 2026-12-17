# Unified All-Actions Hub & Hopin / Workday / Naukri / LinkedIn AI Bots

## Intent & Problem
Today NeuralJobs splits workflows across multiple tabs (`Command OS`, `AI Agents`, `Job Pipeline`, `AI Browser`) and subpanels, `Command OS` fleet cards are read-only, and portal coverage outside Hopin-style Greenhouse/Lever discovery lacks dedicated Workday, Naukri India, and LinkedIn workflows or persistent site-wide AI chatbots.

## Goals
1. **One-Spot Access Everywhere**: Any action across the app (job hunting, portal bots, bookmarklet autofill, resume parsing, JD tailoring, mock interviews, pitch decks, URL inspection, backup) is executable from one searchable **`All Actions · ⌘K`** command palette reachable from every tab header + keyboard shortcut + clickable `AGENT_FLEET` launchers.
2. **Site-Wide Persistent AI Bots & Chatbots**: A floating multi-bot **AI Chatbot Dock** is pinned across every workspace tab (with quick mode pills for All-In-One, Hopin Express, Workday, Naukri India, LinkedIn Referrals, and Interview/Pitch) plus an interactive multi-bot drawer on the landing page.
3. **Featured Portal Integrations (Hopin, Workday, Naukri, LinkedIn)**:
   - **Hopin Express**: Live ATS discovery + pre-written Apply Email & Insider Referral draft pairing + Resume match.
   - **Workday ATS**: Bookmarklet supporting Workday `data-automation-id` / `data-uxi-element-id` inputs, Workday screening Q&A generator, and `myworkdayjobs.com` search launcher.
   - **Naukri India**: Resume-grounded Naukri headline & key-skills builder, India city/freshness search deep links (`Bengaluru`, `Hyderabad`, `Gurugram`, `Pune`, `Mumbai`, `Remote`), and Recruiter DM generator.
   - **LinkedIn**: Alumni/insider People search builder, `<300`-char connection request note, follow-up referral DM, and hiring-post X-Ray launcher.

## Compliance & Privacy Constraints
- Zero portal passwords, cookies, or CAPTCHA bypasses; external portals use public ATS JSON APIs, deep search links, generated copy/messages, and the client-side 1-click bookmarklet in the user's own signed-in tab.
- Ground all generated emails, headlines, DMs, and screening answers strictly in the candidate's real uploaded resume/profile data.
- Stateless public endpoints (`POST /api/ai/agent`, etc.) remain free-tier safe with zero server-side SQLite or disk writes.
