# Autonomy & Permission System

## Operating Modes

- **Assistant Mode (Default):** Executes Level 1 actions automatically and pauses for user confirmation on Level 2–4 actions.
- **Autonomous Mode:** Executes Level 1 and explicitly pre-authorized Level 2 workflows independently, while still enforcing confirmation on Level 3 and explicit approval on Level 4.

---

## Permission Matrix

| Level | Name | Allowed Actions | Approval Policy |
|---|---|---|---|
| **Level 1** | **Automatic** | Browse public websites, read public info, research topics, analyze documents, search & compare jobs, generate reports, draft customized resumes, organize files in designated folders | Runs automatically |
| **Level 2** | **Pre-Authorized Execution** | Navigate authenticated websites, fill online forms, upload approved documents, manage permitted browser sessions, update task records, execute predefined workflows | Pre-authorized in Autonomous Mode; asks in Assistant Mode |
| **Level 3** | **Confirmation Required** | Submit job applications (unless covered by an explicit policy), send emails or external messages, create accounts, modify account settings, share personal documents externally | Requires explicit confirmation before execution |
| **Level 4** | **Explicit Approval Always** | Payments, purchases, financial transactions, password/security changes, irreversible account deletion, legally binding commitments | Always blocked until explicit human approval |

---

## Audit & Revocation Guarantees

1. **Persistent Storage:** All permissions and mode settings are stored locally in SQLite (`permissions` and `settings` tables).
2. **Instant Revocation:** Any pre-authorized workflow or mode can be revoked immediately from the **Permissions & Security** tab in the dashboard.
3. **Complete Activity Log:** Every action records timestamp, acting agent, permission level, target, status, and summary.
4. **No Credential Exposure:** Passwords, cookies, and authentication tokens are never written to logs or returned to the UI.
