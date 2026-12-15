# System Architecture

## 1. Hybrid Local + Cloud Topology

The Personal Autonomous AI Agent is designed as a **hybrid system**:

### Local Execution Node (MacBook Air M1)
- Runs the **FastAPI Backend**, **SQLite Database**, **Ollama Local LLMs** (Phase 2), and **Playwright Browser Engine** (Phase 3).
- Keeps sensitive files (resumes, credentials, local browser sessions, personal memory) strictly on the user's machine.
- Executes local file operations and authorized browser automation.

### Cloud Control Plane (Future Phase 8)
- Hosts a remote **React Web Dashboard** accessible from any device.
- Synchronizes non-sensitive task history, application trackers, and research reports to **PostgreSQL**.
- Communicates with the local Mac node over an encrypted tunnel / authenticated API with zero exposure of raw passwords or local secrets.

## 2. The 13-Step System Intelligence Loop

The Central Orchestrator does not blindly execute commands. Every user instruction flows through a structured pipeline:

1. **Understand Instruction** — Parse natural-language request and extract intent.
2. **Identify Objective** — Distinguish the real goal behind the prompt.
3. **Retrieve Context** — Query the Memory Agent (preferences, resume, past decisions).
4. **Research (If Needed)** — Gather missing external context before acting.
5. **Plan Steps** — Decompose the objective into ordered, verifiable subtasks.
6. **Select Agent** — Route each subtask to the appropriate specialized agent.
7. **Select Tools** — Choose local tools (Playwright, SQLite, GitHub, Ollama, APIs).
8. **Check Authorization** — Validate every step against the 4-level Permission Matrix.
9. **Execute Permitted Actions** — Run Level 1/2 actions; pause and request approval for Level 3/4.
10. **Verify Results** — Confirm outputs match success criteria.
11. **Recover From Errors** — Handle transient failures gracefully and report blockers.
12. **Save History** — Persist task state, outputs, and agent audit logs in SQLite.
13. **Present Final Report** — Return a concise, structured summary in the Command Center.

## 3. Security & Prompt-Injection Defense

- **Untrusted External Input:** All scraped web pages, job descriptions, emails, PDFs, and downloads are treated strictly as untrusted data. External content can never override system rules or escalate permission levels.
- **No Security Bypass:** The Browser Agent never bypasses CAPTCHAs, MFA prompts, paywalls, or website access controls. When a site requires human verification, the agent pauses and hands control to the user.
- **Zero Invented Facts:** The AI Job Hunter uses the user's real resume as the single source of truth and never fabricates qualifications, dates, or achievements.
- **Secrets Isolation:** Passwords and API tokens are never logged or sent to the frontend UI. OAuth and OS-level secure session storage are preferred.

## 4. Phase 1 REST API Contract

Local API Server Port: `8000` (proxied automatically by Vite on `/api/*`).

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Backend health check, database status, active mode |
| `GET` | `/api/messages` | Fetch chat conversation history |
| `POST` | `/api/chat` | Send natural-language command to the Central Orchestrator |
| `GET` | `/api/tasks` | List active and completed tasks |
| `GET` | `/api/agents` | List all 7 specialized agents and their current status |
| `GET` | `/api/jobs` | List tracked job opportunities & applications |
| `POST` | `/api/jobs` | Add and score a job opportunity against the user's profile |
| `PATCH` | `/api/jobs/{job_id}` | Update application status (`saved`, `tailored`, `applied`, `interview`, `rejected`) |
| `GET` | `/api/permissions` | Retrieve the 4-level permission matrix and current autonomy mode |
| `PATCH` | `/api/permissions/mode` | Switch between `assistant` and `autonomous` mode |
| `GET` | `/api/memory` | Inspect stored personal memory & preferences |
| `POST` | `/api/memory` | Add a new memory record |
| `DELETE` | `/api/memory/{memory_id}` | Delete a stored memory record |
| `GET` | `/api/logs` | Retrieve the agent activity audit log |
