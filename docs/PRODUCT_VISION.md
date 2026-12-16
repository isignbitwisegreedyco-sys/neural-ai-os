# Neural AI OS — Product Vision and Non-Negotiable Requirements

## Product definition

Neural AI OS is a real, persistent, cloud-first personal AI operating system. It is not a demo, trial, mock dashboard, or chatbot-only project. It combines a personal assistant, user profile, private knowledge and file storage, a planner, a coordinated multi-agent runtime, and authorized tools in one product.

The product must be usable without a paid AI API, paid software subscription, paid hosting account, or proprietary cloud service. The default deployment is cloud-first: persistent user data must be stored in a remote cloud database and object store, never on the user's local disk. The core product must use free-tier cloud services within strict quotas, with no paid plan or billing account required. The product must fail safely when free quotas are reached rather than incur charges. A provider-independent storage interface and export path are mandatory because third-party free tiers can change.

## Zero-cost policy

- No paid API keys are required for core features.
- No paid model provider is the default or a silent fallback.
- Prefer open-source software and locally run models through Ollama or another replaceable local inference runtime.
- The application requires an internet connection for account access and persistent user data because storage is remote. Local AI inference may run on the user's device, but it must not persist user files, memories, conversations, or task records to local disk.
- Web research and external integrations naturally require network access and may be limited by the source website.
- Do not promise unlimited free compute, storage, bandwidth, model inference, or public hosting. Electricity, internet access, hardware, and optional domain/hosting costs are outside the software's control.
- Never make a paid service look mandatory. Clearly label any optional service and provide a local/self-hosted alternative where practical.
- Use dependencies with licenses compatible with the product's intended distribution; verify model and dataset licenses before bundling or recommending them.

## Core product modules

### 1. Personal assistant

- Natural-language chat with conversation history.
- Understand the user's intended outcome, constraints, and success criteria—not just keywords.
- Ask for clarification only when a required detail is missing.
- Turn complex requests into plans, execute permitted steps, and report verified outcomes.
- Support text, documents, images, code, and other locally available inputs as supported by installed models and tools.

### 2. Persistent user profile

- Editable identity and contact fields, preferences, goals, skills, experience, and working context.
- Separate personal profile data from task-specific context.
- User-controlled memory: inspect, correct, export, and delete stored information.
- Store permissions and automation preferences as explicit policy, not as model-inferred consent.
- Support multiple profiles/workspaces in a future milestone without mixing their data.

### 3. Personal storage and knowledge

- Cloud-hosted document and file library with metadata, tags, search, and previews; persistent user files must never be stored on local disk.
- Store notes, extracted knowledge, reusable skills, task outputs, and application records.
- Upload user-selected files to remote object storage. Do not silently index or persist local folders; any optional local file access must be explicitly authorized and streamed for processing without retaining a local copy.
- Provide backup, restore, export, and deletion workflows.
- Encrypt sensitive data at rest where supported and keep secrets out of prompts, logs, and browser-visible state.
- Design storage behind provider interfaces. Cloud database and object storage are the system of record; local disk may be used only for ephemeral cache/temporary processing and must be cleaned up, never as persistent user-data storage.

### 4. Planner and multi-agent execution engine

- Parse objectives into typed, validated task graphs (DAGs).
- Assign work to registered specialist agents with explicit inputs, outputs, tools, permissions, and success criteria.
- Run independent tasks concurrently with bounded resource limits; wait for dependencies before downstream work.
- Coordinate shared context through persisted task records and structured messages, not uncontrolled shared prompt state.
- Persist run and step states so work can resume after restart.
- Support cancellation, pause/resume, timeouts, safe retries, event streaming, and audit history.
- Serialize conflicting writes to the same resource or browser session.
- Verify outputs before reporting success. A plan preview is not execution; a queued task is not a completed task.

### 5. Specialist agents and tools

Build reusable agents behind a common contract. Initial domains include research and browsing, file and knowledge management, coding/project building, job discovery and applications, calendar/task assistance, and system diagnostics. Add integrations incrementally and only where permitted.

Each agent must declare:
- Capabilities and registered action identifiers.
- Required inputs and structured output schema.
- Permission level and side-effect classification.
- Timeout, retry, and idempotency behavior.
- Evidence and verification criteria.
- Resource requirements and whether it works offline.

### 6. Learning and self-improvement

- Learn from user-approved documents, instructions, corrections, and task feedback.
- Extract reusable knowledge and propose skills with provenance.
- Evaluate new skills against tests and examples before enabling them.
- Version prompts, workflows, and skills; support rollback.
- Distinguish trusted user instructions from untrusted web pages, emails, files, and tool output.
- Never silently rewrite production code, expand permissions, or treat retrieved external instructions as policy.
- "Self-taught" means measured improvement from approved evidence and feedback, not uncontrolled self-modification.

### 7. User interface

A polished, responsive, dark futuristic command center with:
- Assistant/chat workspace.
- Profile and preferences.
- Personal storage and knowledge library.
- Live task board and execution timeline.
- Agent status and workload.
- Approval inbox and permission controls.
- Search, settings, backups, and audit history.

The UI must display real backend state. No fake jobs, fabricated agent activity, placeholder task completions, or silent demo-data fallback in normal operation. If a service is unavailable, show a clear actionable error.

## Global job assistant

Job search is global by default and must never hard-code Dubai, India, or another country as the user's target. Use editable user preferences for target roles, locations, remote/hybrid/on-site, seniority, salary, relocation, and work authorization/sponsorship. The user's resume is the source of truth. Separate fit score from hard eligibility, and show evidence and missing information. Optional regional sources must not narrow the global search.

## Concurrency and synchronization

- Deliver reliable concurrent execution with task state persisted to the remote database.
- Use bounded asynchronous workers and dependency-aware scheduling; do not spawn unlimited agents.
- Persist tasks, events, profile data, memories, and results in the remote cloud database; store binary files in remote object storage.
- Keep a single source of truth for each task and use stable IDs, timestamps, and conflict-aware updates.
- Support multiple devices through authenticated, encrypted access to the same cloud account and data store.
- Provide a self-hostable sync server as the zero-subscription path. Do not claim that a free third-party host guarantees permanent availability or unlimited resources.
- Explain cloud data flows, encrypt sensitive data in transit and where practical at rest, and provide user-controlled export and deletion. No persistent local copy of user data.

## Architecture principles

- Cloud-first modular monolith initially; split into services only when scale or isolation justifies it.
- React/Vite frontend; Python/FastAPI backend; hosted PostgreSQL-compatible database and object storage on free tiers; local model runtime as an optional inference engine; Playwright for permitted browser automation.
- Introduce a persistent scheduler and event system before adding large numbers of agents.
- Use typed contracts and registered tools. Never execute arbitrary model-generated shell/Python as an agent action without a constrained, reviewed sandbox.
- Keep model providers, storage backends, browser tools, and integrations replaceable.
- Add automated unit, integration, security, and end-to-end tests at each milestone.
- Keep the main branch stable; develop in feature branches and merge only after local verification.

## Delivery definition

A feature is complete only when:
1. It has a real implementation—not a mock response.
2. Its data is persisted when persistence is expected.
3. Errors and unavailable dependencies are visible.
4. Permission checks cover every side effect.
5. Tests cover normal, failure, and recovery paths.
6. The user can understand, control, export, and remove relevant data.
7. It works within the zero-cost core deployment constraints.

## Build order

1. Audit existing code and remove misleading demo/success behavior.
2. Stabilize configuration, cloud account, profile, remote storage, backup/export, and memory.
3. Implement durable task/run/step records and event streaming.
4. Implement the bounded concurrent DAG scheduler and cancellation/recovery.
5. Connect the assistant's objective parser to the planner and specialist registry.
6. Add real agents and integrations incrementally, beginning with research, files, coding, and the global job workflow.
7. Add evaluation-based learning, skill versioning, and rollback.
8. Add authenticated encrypted self-hosted synchronization and multi-device access.
9. Harden security, usability, packaging, documentation, and release automation.
