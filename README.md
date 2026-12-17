# NeuralJobs / Neural AI OS — Zero-Cost Multi-Agent Career OS

Open-source (MIT) multi-agent career & job-hunting OS built to work **from Day One at \$0 cost** with zero mandatory sign-up on GitHub Pages, while optionally supporting a local **FastAPI + Ollama + Playwright** backend or **Vercel + Supabase** cloud sync.

## 3 Operating Modes

1. **Zero-Cost Browser Mode (Default on GitHub Pages — No Sign-Up Required)**
   - Click **Get started free** / **Start free — no sign-up** to enter immediately.
   - All data (profile, jobs, parsed posts, company boards, memories, knowledge, interview sessions, pitch decks, application vault, and portal sign-in tracker) saves locally in your browser's `localStorage`.
   - Client-side resume/PDF parsing auto-detects skills, and 1-click **Export Backup** downloads a portable JSON snapshot.
2. **Local FastAPI Backend Mode (`localhost:8000`)**
   - Unlocks live ATS discovery (`backend/agents/discovery_sources.py`), Playwright browser inspection & form auto-fill (`backend/agents/browser_agent.py`), Level-3 Gmail API/SMTP dispatch (`backend/agents/email_sender.py`), Python sandbox execution, and optional local **Ollama** (`llama3.2`) inference.
3. **Optional Cloud Sync Mode (Vercel + Supabase)**
   - Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (plus backend `SUPABASE_URL` / `SUPABASE_ANON_KEY`) to enable cross-device cloud persistence, auth, and durable task runs.

## 8-Agent Fleet (`Command OS`)

One command box (`frontend/src/lib/wishCommander.js`) routes natural-language wishes to 8 specialized agents:

| # | Agent | What It Does |
|---|-------|--------------|
| 1 | **Wish Commander** | Master router & workflow orchestrator across all tabs and agents |
| 2 | **Multi-Portal Job Scout** | Manages 24+ India & Global Greenhouse/Lever company boards + 4 public APIs (`frontend/src/data/jobSources.json`) |
| 3 | **Radar & Post Parser** | 8 one-click X-Ray Radar searches (LinkedIn, Naukri, X, Instagram, Wellfound, Internshala, Direct ATS, LinkedIn Referrers) + Instant Paste-Any-Post Parser |
| 4 | **Auto-Apply & Outreach** | Builds tailored, resume-grounded application emails (`mailto:` in browser mode; Level-3 Gmail API/SMTP with backend) |
| 5 | **Warm Referral Agent** | Crafts 3-line referral notes + LinkedIn insider/alumni search queries |
| 6 | **AI Interview Partner** | Interactive 4-round mock interview coach (Hiring Manager, Technical/Craft, Behavioral STAR, Product & Ownership) with live 0–98 scoring & follow-ups |
| 7 | **Pitch Deck & Site Manager** | Generates a 5-slide candidate pitch deck with full-screen Present Mode and handles board/profile/backup commands |
| 8 | **Portal Sign-In & Auto-Fill** | Tracks 10 job portals (never stores passwords), stores a local Master Application Vault, provides 1-click Copy Chips / ATS Sheet, and generates a self-contained **1-Click Auto-Fill Bookmarklet** |

## Project Structure

```text
personal-ai-agent/
├── LICENSE                                  # MIT Open-Source License
├── README.md
├── vercel.json                              # Optional Vercel serverless config
├── .github/workflows/deploy-pages.yml       # Auto-deploys frontend/dist on push to main
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx                          # Browser / Local / Supabase mode orchestrator
│       ├── data/
│       │   └── jobSources.json              # 4 public APIs + 24+ company boards + 8 Radar portals
│       ├── lib/
│       │   ├── browserWorkspace.js          # Zero-cost localStorage state, JSON export, resume parser
│       │   ├── portalAutofill.js            # 10-portal tracker, vault helpers & 1-click bookmarklet
│       │   ├── wishCommander.js             # 8-agent fleet & natural-language wish router
│       │   └── supabase.js                  # Optional Supabase Auth client
│       └── components/
│           ├── LandingPage.jsx              # Editorial landing page (direct zero-signup launch)
│           ├── AuthModal.jsx                # Zero-Cost Free Mode card (no .env error wall)
│           ├── WorkspaceApp.jsx             # Main tabbed workspace shell
│           ├── CommandCenterTab.jsx         # One-Wish bar, 8-agent fleet, Radar, Boards, Interview, Pitch Deck
│           ├── PortalAutofillPanel.jsx      # Portal sign-in tracker, vault & 1-click bookmarklet
│           └── JobHunterWorkspace.jsx       # Job tracker, Ready-to-Send queue & durable runs
└── backend/
    ├── main.py                              # FastAPI server & REST APIs
    ├── agents/                              # Job discovery, email sender, browser, coding, self-evolve
    ├── migrations/                          # Optional Supabase Postgres schema & RLS policies
    └── tests/                               # 62 automated unit & hardening tests
```

## Quick Start

### Frontend (Zero-Cost Browser Mode)
```bash
cd frontend
npm install
npm run dev
```

### Optional Local Backend (FastAPI + Ollama + Playwright)
```bash
cd backend
source .venv/bin/activate
uvicorn main:app --reload --port 8000
```

### Verification
```bash
# Frontend production build
cd frontend && npm run build

# Backend test suite (62 tests)
PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests -v
```

## Security & Free-Tier Boundaries

- **Zero passwords stored:** The Portal Sign-In & Auto-Fill agent never asks for, saves, or handles passwords, OTPs, 2FA codes, or session cookies. Users sign in safely in their own browser, confirm readiness, and use the local bookmarklet.
- **Zero blind submissions:** Application emails and the Auto-Fill Bookmarklet never auto-submit—every send/submit requires explicit user review.
- **Browser-only limits:** Static hosting on GitHub Pages stores data locally per browser (use JSON Export/Import to move across devices) and cannot bypass LinkedIn/Naukri/Instagram logins or Lever CORS restrictions without running the backend.
- **Deterministic vs. LLM:** In browser-only mode without an API key, the Wish Commander, Post Parser, Interview Partner, and Pitch Deck run on deterministic rules. Add a session Gemini API key or connect local Ollama for LLM reasoning.

## License

Released under the [MIT License](LICENSE).
