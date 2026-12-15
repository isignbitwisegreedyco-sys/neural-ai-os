# Personal Autonomous AI Agent — Neural AI OS

**Live Web App:** https://isignbitwisegreedyco-sys.github.io/neural-ai-os/

> A commercial-grade, local-first, self-evolving Autonomous AI Assistant built on a **100% free, open-source stack**. Combines a sleek 6-tab React Command Center, FastAPI + SQLite backend, File & Resume Ingestion, Authorized Local Folder Access, Playwright Web Browsing & Form Auto-Fill, a Neural Self-Evolve & Auto-Heal Studio, and local Ollama LLM integration under a strict 4-level permission system.

## Key Capabilities (Implemented & Verified)

1. **Neural Chat (Central Orchestrator):** Natural-language command center with direct paperclip file upload, live System Pulse metrics, and automatic local **Ollama** LLM grounding (`backend/agents/ollama_brain.py`) using your uploaded resume and SQLite memory.
2. **Self-Evolve Studio & Auto-Heal Engine (`backend/agents/self_evolve.py`):**
   - Runs real-time Python AST/`py_compile` diagnostics, SQLite `PRAGMA integrity_check`, Ollama detection, and Git snapshot monitoring.
   - **Scan & Auto-Heal:** Repairs missing runtime directories and restores corrupted plugin code from Git automatically.
   - **Develop with a Prompt:** Generates live FastAPI feature endpoints inside `backend/agents/custom_plugins.py`, verifies syntax before writing, commits a Git rollback snapshot, and hot-reloads while running.
3. **Global AI Job Hunter (`backend/agents/job_hunter.py`):** Open to **any person, any role, anywhere in the world** (remote or on-site). Includes an editable **Global Candidate Profile**, dynamic relevance scoring, **Hidden Jobs Radar** (LinkedIn, X, and ATS Boolean X-Ray queries), one-tap **Apply-with-Me** tailored email drafts, **Warm Referral** outreach drafting & tracking, and duplicate-application prevention.
4. **Intelligent Browser & Form Auto-Fill (`backend/agents/browser_agent.py`):** Uses **Playwright Chromium** (with automatic lightweight HTTP form-inspector fallback) to read webpages, detect interactive form fields, auto-fill from profile (Level 2 Preview), and require explicit Level 3 confirmation before submitting. Never fills passwords or bypasses CAPTCHA/MFA.
5. **Files, Resume & Authorized Local Mac Access (`backend/agents/file_context.py`):** Upload PDF, DOCX, TXT, MD, CSV, JSON, or code files (`pypdf` + `python-docx`), paste raw context, and explicitly authorize or revoke local Mac folders for sandboxed file browsing and reading.
6. **4-Level Permission Guardrails & Memory (`docs/PERMISSIONS.md`):** Persistent SQLite memory with full inspect/add/delete controls, Assistant vs. Autonomous Mode toggle, and a complete agent activity audit log.

## Tech Stack (100% Free-First)

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Python, FastAPI, Uvicorn (`--reload`), Pydantic, SQLite
- **Local AI:** Ollama (`llama3.2` on MacBook Air M1)
- **Browser Automation:** Playwright Chromium + HTTP Form Inspector fallback
- **Document Parsing:** `pypdf`, `python-docx`, `python-multipart`

## Project Structure

```text
personal-ai-agent/
├── README.md
├── .gitignore
├── docs/
│   ├── ARCHITECTURE.md        # Hybrid topology, 13-step intelligence loop & API contract
│   ├── PERMISSIONS.md         # 4-level autonomy matrix & security guarantees
│   └── ROADMAP.md             # 8-phase incremental build checklist
├── backend/
│   ├── main.py                # FastAPI server & REST APIs
│   ├── database.py            # SQLite schema & seed data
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
