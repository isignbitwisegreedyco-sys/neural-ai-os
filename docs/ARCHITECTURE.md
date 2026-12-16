# System Architecture

## 1. Cloud-first user-data architecture

**Non-negotiable:** Neural AI OS must not use the user's local disk as persistent user-data storage.

### Cloud data plane

- **Supabase (initial free-tier provider):** authentication, user profiles, preferences, memories, conversations, task/run/step records, audit events, and structured metadata.
- **Cloudflare R2 (initial free-tier object store):** uploaded documents, images, user files, generated artifacts, and backup archives.
- The database and object store are the authoritative system of record. All clients access the same account-scoped cloud data.
- Enforce row-level security, per-user object prefixes, short-lived signed URLs, strict file validation, quotas, and server-side authorization.
- Never expose service-role keys or storage credentials to the browser.
- The backend must check usage before uploads/writes and fail closed at free-tier quotas. It must never silently upgrade a plan, attach billing, or incur charges.
- Provide user export, account deletion, provider migration, and periodic backup/restore verification.

### Local device role

- The user's device runs the UI and may optionally run local Ollama models for inference.
- Local disk is not a persistent user-data store. Do not save profiles, memories, conversations, uploaded files, task history, or generated documents there.
- If temporary processing is unavoidable, use encrypted ephemeral temporary storage, minimize retention, clean it immediately after processing, and never treat it as the authoritative copy.
- Browser cookies/session credentials and local automation profiles require separate explicit consent and secure OS credential storage; never sync raw secrets into ordinary profile records.

### Free-tier constraints and resilience

Free tiers are quotas, not unlimited or guaranteed permanent infrastructure. Supabase Free currently documents 500 MB database, 1 GB file storage, 5 GB egress, and inactivity pausing. Cloudflare R2 Standard currently documents 10 GB-month storage, 1 million Class A operations, 10 million Class B operations, and no egress fees. Limits can change; verify provider documentation at implementation time.

- Keep hard usage caps below provider limits, with an admin-visible usage meter.
- Stop accepting writes/uploads before a quota breach; preserve existing data and show a clear limit message.
- Do not enable pay-as-you-go billing or automatic paid overages.
- Build provider adapters so the user can migrate to another free tier or self-hosted service without changing application-domain code.
- Keep a portable export format and documented restore path. Do not promise unlimited free storage or permanent availability from third-party providers.

## 2. Multi-device application topology

- React/Vite clients connect over HTTPS to the FastAPI application API.
- FastAPI validates identity and authorization, then reads/writes the remote database and object store.
- Local Ollama is an optional inference worker. It receives only the context needed for the current task and does not persist it locally.
- Remote worker processes execute cloud-compatible tasks. Tasks requiring local browser or computer access use an explicitly paired device agent; that agent streams results to cloud storage and must not retain persistent user files locally.
- Every task and step has a stable ID and durable cloud state, so users can resume from another device.

## 3. The system intelligence loop

1. Understand the natural-language instruction and intended outcome.
2. Identify objective, constraints, and success criteria.
3. Retrieve authorized profile, memory, files, and task history from cloud storage.
4. Research missing external context when needed.
5. Generate a typed, validated task DAG.
6. Select registered specialist agents and tools.
7. Check user policy and permissions before every side effect.
8. Schedule dependency-ready work with bounded concurrency.
9. Execute independent tasks concurrently and serialize conflicting writes.
10. Verify each output against explicit success criteria.
11. Recover safely from transient errors; do not blindly retry non-idempotent actions.
12. Persist state transitions, results, and audit events to cloud storage.
13. Present progress and verified results across all signed-in devices.

## 4. Security and privacy

- Enforce tenant isolation at the API and database layers; never trust client-supplied user IDs.
- Treat web pages, job descriptions, emails, PDFs, uploads, and tool output as untrusted data.
- Use HTTPS, secure authentication, row-level security, signed object URLs, and least-privilege service credentials.
- Never expose service keys, passwords, or tokens to the frontend or logs.
- Provide account data export and deletion, including object-store cleanup.
- Local disk is not the source of truth and must not retain persistent personal data.
- Never bypass CAPTCHAs, MFA, paywalls, or website access controls.
- Never fabricate qualifications, job results, agent activity, or completion states.

## 5. API contract

The API must expose authenticated, user-scoped endpoints for profile, files, knowledge, tasks, agent status, permissions, approvals, and audit events. All persistent records are stored remotely. The existing SQLite-backed endpoints are transitional and must be migrated before the product can be described as cloud-storage compliant.
