# Neural AI OS — Cloud-First Personal AI Operating System

**Live Web App:** https://isignbitwisegreedyco-sys.github.io/neural-ai-os/

> A cloud-first personal AI operating system designed around a permanent free-tier stack: Supabase for account-scoped structured data, Cloudflare R2 for private file storage, FastAPI, React, and optional local Ollama inference. Persistent user data must not be stored on the user's local disk. The cloud migration is in progress; see the status notice below before using real personal data.

## Important implementation status

The repository contains legacy SQLite/local-file persistence as well as the newly added cloud storage adapter, Supabase schema migration, quota reservation functions, and authenticated cloud document endpoints. The cloud adapter is not yet wired into every existing profile, memory, task, job, and knowledge endpoint. Until that migration and its tests are complete, this branch is **not yet a fully cloud-only product**. Do not upload sensitive personal data to the legacy endpoints.

See [Cloud Storage Setup](docs/CLOUD_STORAGE_SETUP.md), [Cloud Architecture](docs/ARCHITECTURE.md), [Product Vision](docs/PRODUCT_VISION.md), and [Roadmap](docs/ROADMAP.md).

## Existing capabilities (not all migrated to cloud)

1. **Neural Chat (Central Orchestrator):** Natural-language command center with direct paperclip file upload, live System Pulse metrics, and automatic local **Ollama** LLM grounding (`backend/agents/ollama_brain.py`) using your uploaded resume and SQLite memory.
2. **Self-Evolve Studio & Auto-Heal Engine (`backend/agents/self_evolve.py`):**
   - Runs real-time Python AST/`py_compile` diagnostics, SQLite `PRAGMA integrity_check`, Ollama detection, and Git snapshot monitoring.
   - **Scan & Auto-Heal:** Repairs missing runtime directories and restores corrupted plugin code from Git automatically.
   - **Develop with a Prompt:** Generates live FastAPI feature endpoints inside `backend/agents/custom_plugins.py`, verifies syntax before writing, commits a Git rollback snapshot, and hot-reloads while running.
3. **Global AI Job Hunter (`backend/agents/job_hunter.py`):** Open to **any person, any role, anywhere in the world** (remote or on-site). Includes an editable **Global Candidate Profile**, dynamic relevance scoring, **Hidden Jobs Radar** (LinkedIn, X, and ATS Boolean X-Ray queries), one-tap **Apply-with-Me** tailored email drafts, **Warm Referral** outreach drafting & tracking, and duplicate-application prevention.
4. **Intelligent Browser & Form Auto-Fill (`backend/agents/browser_agent.py`):** Uses **Playwright Chromium** (with automatic lightweight HTTP form-inspector fallback) to read webpages, detect interactive form fields, auto-fill from profile (Level 2 Preview), and require explicit Level 3 confirmation before submitting. Never fills passwords or bypasses CAPTCHA/MFA.
5. **Legacy File Context (`backend/agents/file_context.py`):** Existing upload, pasted context, and authorized local folder features are SQLite/local-filesystem backed and are pending cloud migration. New authenticated cloud upload/list/download/delete endpoints are available under `/api/cloud/files`.
6. **4-Level Permission Guardrails & Memory (`docs/PERMISSIONS.md`):** Persistent SQLite memory with full inspect/add/delete controls, Assistant vs. Autonomous Mode toggle, and a complete agent activity audit log.

## Tech Stack (100% Free-First)

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Python, FastAPI, Uvicorn (`--reload`), Pydantic; legacy SQLite endpoints are being migrated to Supabase
- **Structured cloud data:** Supabase Postgres + Supabase Auth
- **File storage:** Private Cloudflare R2 bucket with signed downloads and quota controls
- **Local AI inference (optional):** Ollama; not used as persistent user-data storage
- **Browser Automation:** Playwright Chromium + HTTP Form Inspector fallback
- **Document Parsing:** `pypdf`, `python-docx`, `python-multipart`
- **Cloud SDKs:** Supabase Python SDK and boto3 (S3-compatible R2 API)

## Project Structure

```text
personal-ai-agent/
├── README.md
├── .gitignore
├── docs/
│   ├── ARCHITECTURE.md        # Cloud-first topology, security and API contract
│   ├── CLOUD_STORAGE_SETUP.md # Supabase + R2 setup and free-quota safeguards
│   ├── MULTI_AGENT_RUNTIME.md # Specialist registry and bounded DAG execution
│   ├── PRODUCT_VISION.md      # Non-negotiable product requirements
│   ├── PERMISSIONS.md         # 4-level autonomy matrix & security guarantees
│   └── ROADMAP.md             # 8-phase incremental build checklist
├── backend/
│   ├── main.py                # FastAPI server & REST APIs
│   ├── database.py            # Legacy SQLite schema (migration in progress)
│   ├── cloud_storage.py       # Supabase Auth/data + Cloudflare R2 adapter
│   ├── migrations/            # Supabase Postgres schema and RLS policies
│   ├── requirements.txt       # Python dependencies
│   └── agents/
│       ├── orchestrator.py    # Central AI Orchestrator
│       ├── ollama_brain.py    # Local Ollama LLM connector (resume + memory grounded)
│       ├── self_evolve.py     # Diagnostics, Auto-Heal & Prompt-to-Code engine
│       ├── custom_plugins.py  # Hot-pluggable router for self-evolved features
│       ├── job_hunter.py      # Agent 1: AI Job Hunter
│       ├── browser_agent.py   # Agent 2: Playwright Browser & Form Auto-Fill
│       └── file_context.py    # Uploads, pasted context & authorized Mac folders
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx            # 6-tab Neural AI OS dashboard
        └── index.css          # Dark glassmorphic neural theme
```

## Quick Start (macOS)

The existing local development workflow is retained temporarily for legacy UI/backend development. It is not the final cloud-only deployment. Configure Supabase and R2 using [Cloud Storage Setup](docs/CLOUD_STORAGE_SETUP.md) before testing the new authenticated cloud file endpoints. The full profile, memory, task, job, and knowledge migration is still pending. The specialist registry and first bounded executor are documented in [Multi-Agent Runtime](docs/MULTI_AGENT_RUNTIME.md); only research, public-page browsing, and read-only diagnostics are executable in this first milestone.

Open two terminal tabs inside `personal-ai-agent/`:

```bash
# Tab 1 — Start FastAPI backend with live hot-reload (port 8000)
cd backend
source .venv/bin/activate
uvicorn main:app --reload --port 8000
```

```bash
# Tab 2 — Start React + Vite Neural AI OS (port 5173)
cd frontend
npm run dev
```

Optional — Enable 100% local AI reasoning with **Ollama**:
```bash
ollama pull llama3.2
```
