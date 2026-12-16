# Cloud Storage Setup (Supabase + Cloudflare R2)

Neural AI OS uses remote cloud services as the planned system of record. **Do not put provider secrets in the frontend, commit them to Git, or send them in chat.**

This guide creates the initial free-tier cloud resources. Provider free-tier limits can change; confirm the current plan and disable all paid overages before using real personal data.

## 1. Create Supabase project

1. Create a project at https://supabase.com.
2. Choose the Free plan and a region suitable for your users.
3. In Project Settings → API, copy the Project URL and the publishable/anon key.
4. Copy the service-role key for backend use only. Treat it as a master secret.
5. Open SQL Editor and run `backend/migrations/001_cloud_user_data.sql`.
6. In Authentication settings, enable email sign-up and configure email confirmation / redirect URLs for the app.
7. Do not disable Row Level Security. The migration enables owner policies.

## 2. Create Cloudflare R2 bucket

1. Create or sign in to a Cloudflare account.
2. Open R2 Object Storage and create a private bucket named `neural-ai-os-user-data`.
3. Create an R2 API token scoped only to this bucket, with object read/write permissions.
4. Copy the account ID, access key ID, and secret access key.
5. Do not enable public bucket access. The application uses short-lived signed download URLs.

## 3. Configure backend environment

Copy `backend/.env.example` to `backend/.env` and fill in the values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`

Keep `backend/.env` out of Git. Never use the service-role key in React/Vite or any `VITE_*` variable.

## 4. Free-quota safety

The application defaults to:
- 15 MB maximum per upload.
- 512 MB maximum per user.
- 8 GB total R2 application budget.

These are conservative application caps, not provider guarantees. The database migration includes a transactional per-user quota reservation function. The API must reserve quota before an upload, release it on failure/deletion, and reject uploads when the quota is reached. No billing or paid overage should ever be enabled automatically.

## 5. Current implementation status

The cloud SDK adapter, environment template, and initial cloud schema are present. The existing application still has legacy SQLite-backed profile, memory, task, job, and file endpoints. **Do not upload real personal data or treat the app as cloud-only until those endpoints have been migrated and tested.** The next implementation step is to wire Supabase Auth, R2 upload/download/delete, quota accounting, and cloud-backed repository methods into the API, then migrate each data domain away from SQLite.

Temporary processing buffers may exist in memory. Persistent user data must not be written to the local filesystem. Any legacy local data migration requires explicit user consent and a verified cloud backup before local deletion.
