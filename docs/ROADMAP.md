# Neural AI OS — Product Roadmap

The roadmap builds a real cloud-first product in verified milestones. Persistent user data must never be stored on local disk. No phase may rely on demo data or paid APIs for core functionality. See [PRODUCT_VISION.md](PRODUCT_VISION.md) for non-negotiable requirements.

## Phase 0 — Audit and trustworthy foundation
- [ ] Audit existing frontend, backend, database, and agent behavior.
- [ ] Remove silent demo-data fallbacks and fabricated success states.
- [ ] Make real API failures visible in the UI.
- [ ] Remove hard-coded job role, country, salary, and authorization assumptions; load editable user preferences.
- [ ] Document current implemented, incomplete, and untested capabilities accurately.
- [ ] Add repeatable local setup and verification commands.

## Phase 1 — Persistent personal workspace
- [ ] Build the editable user profile and preferences as the source of truth.
- [ ] Connect remote database and object storage; persist profile, personal knowledge, notes, memories, and files only in cloud storage.
- [ ] Add search, file metadata, import/export, backup, restore, and deletion.
- [ ] Keep persistent user data remote; encrypt transport, enforce account isolation, and scope optional local file streaming to explicit user authorization.
- [ ] Add schema migrations and persistence tests.

## Phase 2 — Local AI assistant
- [ ] Configure optional local inference such as Ollama; never persist user data to local disk and never use paid API fallback.
- [ ] Connect chat to profile, user-approved memory, files, and task history.
- [ ] Add structured intent/objective extraction and clarification handling.
- [ ] Add model selection based on local hardware capability and disclose model limitations.
- [ ] Support offline assistant workflows where external information is not required.

## Phase 3 — Durable task engine
- [ ] Add persistent task runs, step records, state transitions, and audit events.
- [ ] Implement validated task DAGs and dependency-aware scheduling.
- [ ] Run independent steps concurrently with bounded workers and resource limits.
- [ ] Add pause, resume, cancel, timeout, safe retry, and restart recovery.
- [ ] Add live progress/event streaming and verified completion criteria.
- [ ] Serialize conflicting writes and prevent duplicate non-idempotent actions.

## Phase 4 — Specialist agent framework
- [ ] Define registered agent/action contracts, typed inputs/outputs, permissions, and evidence requirements.
- [ ] Add agent registry, capability discovery, structured inter-agent handoffs, and health reporting.
- [ ] Connect research/browser, file/knowledge, coding, and system agents.
- [ ] Add tests for parallel execution, dependency failures, cancellation, retries, and recovery.

## Phase 5 — Global job assistant
- [ ] Make global search the default; geography and work-mode filters come only from editable preferences.
- [ ] Ingest the user's current resume and profile as verified candidate evidence.
- [ ] Discover and read complete job descriptions from permitted sources.
- [ ] Normalize and deduplicate listings; check freshness and source authenticity.
- [ ] Score fit separately from hard eligibility and explain every result.
- [ ] Research employers and evidence-backed referral paths.
- [ ] Prepare tailored application drafts and track outcomes.
- [ ] Gate external submissions and messages through explicit configured permissions; verify submission results.

## Phase 6 — Coding and project-building agent
- [ ] Build project plans, inspect workspaces, and generate multi-file changes.
- [ ] Use constrained execution environments and explicit workspace permissions.
- [ ] Run formatters, linters, tests, and build verification.
- [ ] Show diffs and preserve rollback points before applying changes.
- [ ] Add Git workflows with user-controlled commits and pushes.

## Phase 7 — Evidence-based learning
- [ ] Ingest user-approved documents and feedback with source provenance.
- [ ] Extract knowledge and propose reusable skills.
- [ ] Evaluate skills against test cases before enabling them.
- [ ] Version prompts, skills, and workflows; add rollback and user controls.
- [ ] Prevent untrusted external content from changing system policy or permissions.

## Phase 8 — Multi-device synchronization
- [ ] Define sync boundaries and conflict-resolution rules.
- [ ] Build an authenticated, encrypted, self-hostable sync service.
- [ ] Support opt-in device pairing and user-controlled data selection.
- [ ] Add exportable cloud backups and recovery for multiple devices.
- [ ] Keep local-only mode fully supported; do not require paid cloud hosting.

## Phase 9 — Release quality
- [ ] Add security, privacy, accessibility, and performance reviews.
- [ ] Add automated backend, frontend, integration, and end-to-end tests.
- [ ] Package simple installation and update flows for supported operating systems.
- [ ] Publish setup, troubleshooting, backup, and recovery documentation.
- [ ] Release only capabilities that have been implemented and verified.

## Zero-cost release gate

- Core features run without paid AI APIs, paid subscriptions, or mandatory hosted services.
- The product has no time-limited trial, feature-gated demo mode, or fake data presented as real.
- Remote cloud database and object storage are the default for all persistent user data; local disk is not used for persistent user data.
- Any optional third-party dependency is disclosed with its limits and a self-hosted/local alternative where practical.
- Hardware, electricity, internet, and optional hosting costs are described honestly; the project does not promise free unlimited infrastructure.
