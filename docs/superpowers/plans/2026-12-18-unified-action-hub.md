# Unified All-Actions Hub & Portal AI Bots Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give NeuralJobs one unified `⌘K` All-Actions command hub, site-wide persistent AI chatbots, clickable fleet launchers, and dedicated Hopin/Workday/Naukri/LinkedIn portal bots backed by the stateless Career AI engine.

**Architecture:** Extend `career_ai_agent.py` and `/api/ai/agent` with explicit `portal_mode` handling (`hopin`, `workday`, `naukri`, `linkedin`) returning copyable `actions.portal_kit` packs alongside `tool_trace`; upgrade `portalAutofill.js` with Workday `data-automation-id` selectors and pure portal-kit generators; add modular UI components (`UnifiedActionHubModal.jsx`, `FloatingBotDock.jsx`, `PortalBotsHub.jsx`) wired into `WorkspaceApp.jsx`, `CommandCenterTab.jsx`, `PortalAutofillPanel.jsx`, `LandingPage.jsx`, and `App.jsx`.

**Tech Stack:** FastAPI + Python `unittest` ASGI, React 18 + Tailwind CSS + Lucide icons, Vite.

**Spec:** `docs/superpowers/specs/2026-12-18-unified-action-hub-design.md`

## Global Constraints
- Zero paid API dependencies; all bots must deliver full utility in Free No-Key Mode and optionally upgrade with ephemeral user Gemini/Groq keys.
- Never store external portal passwords or invent candidate experience/skills.
- Keep stateless Vercel public endpoints free of SQLite or local disk writes.
- Every UI action card/button must execute a real action or navigation.

## Review Focus
- `portal_mode` passed alongside `Comet Page Copilot` webpage content must never break `is_page_copilot` context isolation.
- Workday `data-automation-id` bookmarklet matching must continue to skip `password`/`hidden`/`file`/`submit` inputs and already-filled fields.
- Clicking `⌘K` inside `<input>`/`<textarea>` must still allow normal typing unless `Meta+k` or `Ctrl+k` is pressed (global shortcut checks `(e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"`).
- Floating Bot Dock on mobile (`390px` viewport) must fit cleanly inside viewport bounds without causing horizontal overflow.
- Empty candidate profiles (`resume_text == ""`, `skills_summary == ""`) must produce honest placeholder-free Workday/Naukri/LinkedIn kits without crashing or fabricating claims.

---

### Task 1: Backend `portal_mode` Bots (`hopin`, `workday`, `naukri`, `linkedin`) + `portal_kit` Action Output

**Files:**
- Modify: `backend/agents/career_ai_agent.py` (`run_career_ai_agent`, add `build_portal_bot_kit`)
- Modify: `backend/main.py` (`CareerAiAgentRequest`, `career_ai_agent_endpoint`)
- Test: `backend/tests/test_ai_agent_and_public_fixes.py`

- [ ] **Step 1: Write failing ASGI tests in `backend/tests/test_ai_agent_and_public_fixes.py`** asserting `POST /api/ai/agent` with `portal_mode` `"workday"`, `"naukri"`, and `"linkedin"` emits dedicated `tool_trace` entries and structured `actions["portal_kit"]` payloads without writing to SQLite or inventing skills.
- [ ] **Step 2: Run backend unit test to observe failure (`FAIL`).**
- [ ] **Step 3: Implement `build_portal_bot_kit(...)` and `portal_mode` handling in `backend/agents/career_ai_agent.py` and wire `portal_mode: str = ""` on `CareerAiAgentRequest` + `career_ai_agent_endpoint` in `backend/main.py`.**
- [ ] **Step 4: Re-run full backend `unittest` suite and verify all tests PASS.**

### Task 2: Upgrade Frontend Auto-Fill Bookmarklet & Portal Bot Kits (`portalAutofill.js`, `wishCommander.js`, `jobSources.json`)

**Files:**
- Modify: `frontend/src/lib/portalAutofill.js` (`buildAutofillBookmarklet` Workday attributes, `buildPortalBotKit`, `buildPortalSearchLinks`)
- Modify: `frontend/src/lib/wishCommander.js` (enrich `AGENT_FLEET` with clickable launcher metadata & add Workday/Naukri/LinkedIn wish routes)
- Modify: `frontend/src/data/jobSources.json` (ensure Hopin, Workday, Naukri, LinkedIn featured presets are crystal clear)

- [ ] **Step 1: Update `buildAutofillBookmarklet` to include `data-automation-id` and `data-uxi-element-id` in field matching + add `buildPortalBotKit` and `buildPortalSearchLinks` helpers.**
- [ ] **Step 2: Enrich `AGENT_FLEET` entries with `tab`, `panel`, `portalMode`, `quickWish`, `ctaLabel` and add Workday/Naukri/LinkedIn wish handlers to `executeWishCommand`.**

### Task 3: Build `UnifiedActionHubModal.jsx`, `FloatingBotDock.jsx`, and `PortalBotsHub.jsx`

**Files:**
- Create: `frontend/src/components/UnifiedActionHubModal.jsx`
- Create: `frontend/src/components/FloatingBotDock.jsx`
- Create: `frontend/src/components/PortalBotsHub.jsx`
- Modify: `frontend/src/components/PortalAutofillPanel.jsx` (surface Workday selector support + link into Portal Bots)

- [ ] **Step 1: Build `UnifiedActionHubModal.jsx` (searchable `⌘K` All-Actions Palette covering Bots, Portals, Pipeline, Resume/Vault, Interview/Pitch, AI Browser, Backup).**
- [ ] **Step 2: Build `FloatingBotDock.jsx` (site-wide collapsible multi-bot AI chatbot dock with quick bot switcher: Orchestrator, Hopin, Workday, Naukri, LinkedIn, Interview/Tailor + live response cards & 1-click Copy/Open links).**
- [ ] **Step 3: Build `PortalBotsHub.jsx` (featured Hopin Express · Workday ATS · Naukri India · LinkedIn Referral 4-portal workbench with shared inputs & 1-click triggers).**

### Task 4: Wire Across `App.jsx`, `WorkspaceApp.jsx`, `CommandCenterTab.jsx`, and `LandingPage.jsx`

**Files:**
- Modify: `frontend/src/App.jsx` (`handleSend` accepts optional `{ overrideText, portalMode }` and saves `portal_kit` metadata onto assistant messages cleanly)
- Modify: `frontend/src/components/WorkspaceApp.jsx` (top-bar `All Actions · ⌘K` + `AI Bots` launcher buttons, `⌘K` listener, renders `UnifiedActionHubModal` and `FloatingBotDock` across all tabs)
- Modify: `frontend/src/components/CommandCenterTab.jsx` (adds clickable `AGENT_FLEET` cards, `Portal Bots (Hopin/Workday/Naukri/LinkedIn)` tab panel, and top quick-portal strip)
- Modify: `frontend/src/components/LandingPage.jsx` (adds interactive **Live Portal AI Bots** switcher + dock connecting into Free Workspace cleanly)

### Task 5: Local Tests, Production Build, Vercel Deploy & Live Browser Verification

- [ ] **Step 1: Run `backend/.venv/bin/python -m compileall -q backend` and `backend/.venv/bin/python -m unittest discover -s backend/tests -v`.**
- [ ] **Step 2: Run `VITE_BASE_PATH=/ npm --prefix frontend run build`.**
- [ ] **Step 3: Commit, push to `origin/main`, deploy to Vercel production (`neuraljobs`), wait for `READY`.**
- [ ] **Step 4: Run live `curl` checks against `/api/ai/agent` (`portal_mode`: `workday`, `naukri`, `linkedin`) + live Playwright browser check across Landing Page bots, `⌘K` All-Actions Spot, `Portal Bots`, and Floating Chatbot Dock on desktop & mobile.**
