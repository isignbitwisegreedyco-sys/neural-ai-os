# Incremental Development Roadmap

Every phase is built, tested, and verified before moving to the next milestone.

## Phase 1 — Foundation (Current)
- [x] Create clean repository structure and GitHub documentation
- [x] Set up Python FastAPI backend with SQLite persistence
- [x] Set up React + Vite + Tailwind CSS dark futuristic dashboard (12 modules)
- [x] Connect frontend and backend via REST API
- [x] Build working AI Chat / Command Center with live task & activity logging
- [x] Implement Central AI Orchestrator & initial AI Job Hunter module (Dubai Associate Consultant profile + match scoring + duplicate detection)
- [x] Build interactive Memory Management & 4-Level Permissions UI
- [x] End-to-end backend API verification and frontend production build check

## Phase 2 — AI Brain (Ollama Local LLM)
- [ ] Install and configure Ollama on MacBook Air M1 (e.g., `llama3.2` or `qwen2.5`)
- [ ] Connect Central Orchestrator to local Ollama API (`http://localhost:11434`)
- [ ] Implement structured JSON task planning and step decomposition
- [ ] Add semantic memory retrieval and optional external LLM API adapter

## Phase 3 — Intelligent Browser Agent (Playwright)
- [ ] Install Playwright and Chromium locally
- [ ] Build semantic DOM reader (accessibility tree + clean text extraction)
- [ ] Implement multi-tab navigation, scrolling, and authorized session persistence
- [ ] Add live Browser Activity viewer with screenshots and CAPTCHA/MFA handoff

## Phase 4 — AI Job Hunter Full Pipeline
- [ ] Real resume PDF/DOCX ingestion (single source of truth)
- [ ] Automated job discovery across LinkedIn, Indeed, Glassdoor, GulfTalent, Bayt, Naukrigulf, and company portals (within access rules)
- [ ] Automated company research and job-vs-resume gap analysis
- [ ] Tailored resume & cover letter generator (strictly grounded in real resume)

## Phase 5 — Application Automation
- [ ] Authorized login session reuse
- [ ] Intelligent form filling and approved document upload
- [ ] Level 3 approval queue in the dashboard before submission
- [ ] Post-submission verification, status tracking, and follow-up drafts

## Phase 6 — Deep Research Agent
- [ ] Multi-source web exploration and cross-checking
- [ ] Claim verification and source reliability scoring
- [ ] Exportable Markdown/PDF research reports with clickable citations

## Phase 7 — AI Application Builder
- [ ] Product requirements and UI/UX spec generation
- [ ] Multi-file React/Python project scaffolding and editing
- [ ] Automated test runner, debugging loop, and GitHub commit/PR workflow

## Phase 8 — Advanced Autonomy & Hybrid Cloud
- [ ] Cloud dashboard deployment (free tier) + PostgreSQL migration
- [ ] Encrypted local-to-cloud bridge for remote task execution
- [ ] Scheduled recurring workflows and multi-agent collaboration
