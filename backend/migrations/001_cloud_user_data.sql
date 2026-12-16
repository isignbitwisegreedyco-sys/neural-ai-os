-- Neural AI OS cloud-first data model.
-- Run in Supabase SQL Editor. All persistent user data belongs to an authenticated user.
-- The service-role key is backend-only; browser clients use Supabase Auth + RLS.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_object_key text,
  profile_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preference_key text not null,
  preference_value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique(user_id, preference_key)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system','agent')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null default 'general',
  memory_key text not null,
  memory_value jsonb not null,
  source_ref text,
  confidence numeric(4,3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, category, memory_key)
);

create table if not exists public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source_type text not null default 'user',
  source_ref text,
  content_text text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.task_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  objective text not null,
  status text not null default 'queued'
    check (status in ('draft','queued','running','waiting_approval','partial','failed','completed','cancelled')),
  plan_json jsonb not null default '{}'::jsonb,
  result_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.task_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null references public.task_runs(id) on delete cascade,
  step_key text not null,
  agent_key text not null,
  action_key text not null,
  status text not null default 'pending'
    check (status in ('pending','ready','running','waiting_approval','succeeded','failed','skipped','cancelled')),
  dependencies jsonb not null default '[]'::jsonb,
  input_json jsonb not null default '{}'::jsonb,
  output_json jsonb not null default '{}'::jsonb,
  error_text text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  unique(run_id, step_key)
);

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid references public.task_runs(id) on delete set null,
  step_id uuid references public.task_steps(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  object_key text not null unique,
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  extracted_text text not null default '',
  document_type text not null default 'context',
  is_resume boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  company text not null,
  location text not null default 'Any location',
  source_url text,
  status text not null default 'saved',
  match_score integer,
  eligibility text not null default 'review_required',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  description text not null default '',
  skill_version integer not null default 1,
  definition jsonb not null default '{}'::jsonb,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique(user_id, slug)
);

create table if not exists public.user_storage_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  used_bytes bigint not null default 0 check (used_bytes >= 0),
  updated_at timestamptz not null default now()
);

-- Global app budget prevents aggregate usage from exceeding the configured R2 free-tier cap.
create table if not exists public.system_storage_usage (
  singleton boolean primary key default true check (singleton),
  used_bytes bigint not null default 0 check (used_bytes >= 0),
  updated_at timestamptz not null default now()
);
insert into public.system_storage_usage(singleton, used_bytes)
values (true, 0) on conflict (singleton) do nothing;
revoke all on public.system_storage_usage from anon, authenticated;

create index if not exists idx_messages_owner_conversation on public.messages(user_id, conversation_id, created_at);
create index if not exists idx_memories_owner on public.memories(user_id, category);
create index if not exists idx_task_runs_owner on public.task_runs(user_id, created_at desc);
create index if not exists idx_task_steps_run on public.task_steps(user_id, run_id, created_at);
create index if not exists idx_activity_events_owner on public.activity_events(user_id, created_at desc);
create index if not exists idx_documents_owner on public.documents(user_id, created_at desc);
create index if not exists idx_jobs_owner on public.job_applications(user_id, created_at desc);

-- RLS is mandatory. The backend also scopes every service-role query by verified user_id.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','user_preferences','conversations','messages','memories',
    'knowledge_items','task_runs','task_steps','activity_events','documents',
    'job_applications','user_storage_usage'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner_policy', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t || '_owner_policy', t
    );
  end loop;
end $$;

alter table public.skills enable row level security;
drop policy if exists skills_read_builtin_or_owner on public.skills;
drop policy if exists skills_owner_write on public.skills;
create policy skills_read_builtin_or_owner on public.skills
  for select to authenticated using (user_id is null or auth.uid() = user_id);
create policy skills_owner_write on public.skills
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Reserve bytes transactionally to avoid concurrent uploads exceeding a per-user quota.
create or replace function public.reserve_user_storage(
  p_user_id uuid, p_bytes bigint, p_user_limit bigint, p_total_limit bigint
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare user_total bigint; global_total bigint;
begin
  if p_bytes <= 0 or p_user_limit <= 0 or p_total_limit <= 0 then
    raise exception 'Invalid storage reservation';
  end if;

  insert into public.user_storage_usage(user_id, used_bytes)
  values (p_user_id, 0) on conflict (user_id) do nothing;
  select used_bytes into user_total from public.user_storage_usage
    where user_id = p_user_id for update;
  user_total := user_total + p_bytes;
  if user_total > p_user_limit then raise exception 'USER_STORAGE_QUOTA_EXCEEDED'; end if;

  select used_bytes into global_total from public.system_storage_usage
    where singleton = true for update;
  global_total := global_total + p_bytes;
  if global_total > p_total_limit then raise exception 'GLOBAL_STORAGE_BUDGET_REACHED'; end if;

  update public.user_storage_usage set used_bytes = user_total, updated_at = now()
    where user_id = p_user_id;
  update public.system_storage_usage set used_bytes = global_total, updated_at = now()
    where singleton = true;
  return user_total;
end;
$$;

create or replace function public.release_user_storage(p_user_id uuid, p_bytes bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare new_total bigint;
begin
  update public.user_storage_usage
    set used_bytes = greatest(0, used_bytes - greatest(p_bytes, 0)), updated_at = now()
    where user_id = p_user_id returning used_bytes into new_total;
  update public.system_storage_usage
    set used_bytes = greatest(0, used_bytes - greatest(p_bytes, 0)), updated_at = now()
    where singleton = true;
  return coalesce(new_total, 0);
end;
$$;

revoke all on function public.reserve_user_storage(uuid,bigint,bigint,bigint) from public, anon, authenticated;
revoke all on function public.release_user_storage(uuid,bigint) from public, anon, authenticated;
grant execute on function public.reserve_user_storage(uuid,bigint,bigint,bigint) to service_role;
grant execute on function public.release_user_storage(uuid,bigint) to service_role;
