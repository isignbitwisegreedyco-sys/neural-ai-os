# Personal Autonomous AI Agent

> A hybrid (Local MacBook Air M1 + Cloud) Personal Autonomous AI Assistant built with a **free-first, open-source stack**. Designed to understand natural-language instructions, plan tasks, research the web, automate authorized browser workflows, hunt for jobs, build apps, and manage personal productivity under a strict 4-level permission system.

## Project Status

- **Current Milestone:** Phase 1 — Foundation (Completed & Tested)
- **Next Milestone:** Phase 2 — Local AI Brain (Ollama Integration)
- **Target Hardware:** Apple Silicon MacBook Air M1 (macOS) + Future Cloud Sync
- **Budget Philosophy:** 100% Free & Open-Source First

## Core Architecture

The system uses a **Central AI Orchestrator** that receives natural-language instructions, checks authorization rules, retrieves personal memory, and delegates work to **7 specialized AI agents**:

| # | Agent | Priority | Core Responsibilities | Status |
|---|---|---|---|---|
| 1 | **AI Job Hunter** | Priority 1 | Job discovery (Dubai, UAE — Associate Consultant & related roles), resume matching, company research, tailored CVs, duplicate detection, application tracking | Phase 1 Module Live |
| 2 | **Intelligent Browser Agent** | Priority 2 | Semantic web navigation, DOM extraction, multi-tab handling, authorized sessions via Playwright (never bypasses CAPTCHA/MFA) | Planned (Phase 3) |
| 3 | **Deep Research Agent** | Priority 3 | Multi-source investigation, claim verification, structured reports with citations | Planned (Phase 6) |
| 4 | **AI Application Builder** | Priority 4 | Requirements, UI/UX, full-stack React/Python code generation, debugging, GitHub workflows | Planned (Phase 7) |
| 5 | **Personal Productivity Agent** | Priority 5 | Tasks, reminders, email drafting, calendar workflows, daily summaries | Planned (Phase 8) |
| 6 | **AI Tool Integration Agent** | Priority 6 | Official APIs, OAuth, modular model routing (Ollama + optional external LLMs) | Planned (Phase 8) |
| 7 | **Memory Agent** | Cross-Cutting | Stores preferences, professional profile, projects, decisions, and feedback with inspect/edit/export/delete controls | Phase 1 SQLite Live |

For full system design and API contracts, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Autonomy & 4-Level Permission System

Safety and user control are first-class features. Every action is governed by a persistent permission matrix and logged with the acting agent's identity:

- **Level 1 — Automatic:** Browse public sites, research, analyze documents, search/rank jobs, draft tailored resumes, organize files in designated folders.
- **Level 2 — Pre-Authorized Execution:** Navigate authenticated sites, fill forms, upload approved documents, update task records, execute predefined workflows.
- **Level 3 — Confirmation Required:** Submit job applications (unless explicitly pre-authorized), send external emails/messages, create accounts, change settings, share personal files.
- **Level 4 — Explicit Approval Always:** Payments, purchases, financial transactions, password/security changes, irreversible deletions, legally binding commitments.

Supports both **Assistant Mode** (ask before sensitive actions) and **Autonomous Mode** (run explicitly pre-authorized workflows independently). See [`docs/PERMISSIONS.md`](docs/PERMISSIONS.md) for full details.

## Tech Stack (Free-First)

- **Frontend:** React, Vite, JavaScript, Tailwind CSS (Dark Futuristic Command Center)
- **Backend:** Python, FastAPI, Uvicorn, Pydantic
- **Database:** SQLite (Phase 1 local development) -> PostgreSQL (future cloud production)
- **Local AI (Phase 2):** Ollama (runs locally on MacBook Air M1)
- **Browser Automation (Phase 3):** Playwright
- **Version Control:** Git & GitHub

## Project Folder Structure

```text
personal-ai-agent/
├── README.md                  # Project overview & quick start (this file)
├── .gitignore                 # Excludes venv, node_modules, local DBs, secrets
├── docs/
│   ├── ARCHITECTURE.md        # Hybrid architecture, 13-step intelligence loop & API spec
│   ├── PERMISSIONS.md         # 4-level autonomy model & security rules
│   └── ROADMAP.md             # 8-phase incremental build checklist
├── backend/
│   ├── main.py                # FastAPI server & REST API endpoints
│   ├── database.py            # SQLite connection, schema & seed data
│   ├── requirements.txt       # Python dependencies
│   └── agents/
│       ├── __init__.py
│       ├── orchestrator.py    # Central AI Orchestrator & intent router
│       └── job_hunter.py      # Agent 1: AI Job Hunter module
└── frontend/
    ├── package.json           # Node/Vite dependencies
    ├── index.html             # App entry point
    ├── vite.config.js         # Vite + API proxy configuration
    └── src/
        ├── main.jsx           # React bootstrap
        ├── index.css          # Tailwind CSS dark futuristic theme
        └── App.jsx            # 12-module AI Command Center dashboard
```

## Quick Start (macOS)

Open two terminal tabs inside `personal-ai-agent/`.

### 1. Start the Backend (FastAPI + SQLite)

```bash
cd backend
source .venv/bin/activate
uvicorn main:app --reload --port 8000
```

Verify the API is live on port `8000` at `/api/health` (interactive Swagger docs at `/docs`).

### 2. Start the Frontend (React + Vite)

```bash
cd frontend
npm run dev
```

Open the AI Command Center in your browser on `localhost` port `5173`.

## Roadmap

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the complete 8-phase engineering checklist:

- [x] **Phase 1:** Foundation (Project Structure, FastAPI, SQLite, React Dashboard, Chat, Orchestrator, Job Hunter v1)
- [ ] **Phase 2:** AI Brain (Ollama Local LLM, Natural-Language Planning, Memory Retrieval)
- [ ] **Phase 3:** Intelligent Browser Agent (Playwright, Semantic DOM Extraction, Session State)
- [ ] **Phase 4:** AI Job Hunter Full Pipeline (Resume Ingestion, Portal Discovery, Company Research, Tailored CVs)
- [ ] **Phase 5:** Application Automation (Form Completion, Uploads, Approval Workflow)
- [ ] **Phase 6:** Deep Research Agent (Multi-Source Verification & Cited Reports)
- [ ] **Phase 7:** AI Application Builder (Code Generation, Testing, GitHub Automation)
- [ ] **Phase 8:** Advanced Autonomy (Cloud Dashboard, Sync, Scheduled Tasks, Multi-Agent Collaboration)
