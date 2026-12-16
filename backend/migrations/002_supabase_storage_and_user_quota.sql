-- Private Supabase Storage bucket + authenticated user-scoped quota RPCs.
-- Run after 001_cloud_user_data.sql when deploying without Cloudflare R2 or service_role keys.

insert into storage.buckets (id, name, public, file_size_limit)
values ('user-documents', 'user-documents', false, 15728640)
on conflict (id) do update set public = false, file_size_limit = 15728640;

drop policy if exists user_documents_owner_select on storage.objects;
drop policy if exists user_documents_owner_insert on storage.objects;
drop policy if exists user_documents_owner_update on storage.objects;
drop policy if exists user_documents_owner_delete on storage.objects;

create policy user_documents_owner_select on storage.objects
  for select to authenticated
  using (bucket_id = 'user-documents' and auth.uid()::text = (storage.foldername(name))[1]);

create policy user_documents_owner_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'user-documents' and auth.uid()::text = (storage.foldername(name))[1]);

create policy user_documents_owner_update on storage.objects
  for update to authenticated
  using (bucket_id = 'user-documents' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'user-documents' and auth.uid()::text = (storage.foldername(name))[1]);

create policy user_documents_owner_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'user-documents' and auth.uid()::text = (storage.foldername(name))[1]);

create or replace function public.reserve_my_storage(
  p_bytes bigint, p_user_limit bigint, p_total_limit bigint
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare caller_id uuid;
begin
  caller_id := auth.uid();
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  return public.reserve_user_storage(caller_id, p_bytes, p_user_limit, p_total_limit);
end;
$$;

create or replace function public.release_my_storage(p_bytes bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare caller_id uuid;
begin
  caller_id := auth.uid();
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  return public.release_user_storage(caller_id, p_bytes);
end;
$$;

revoke all on function public.reserve_my_storage(bigint,bigint,bigint) from public, anon;
revoke all on function public.release_my_storage(bigint) from public, anon;
grant execute on function public.reserve_my_storage(bigint,bigint,bigint) to authenticated;
grant execute on function public.release_my_storage(bigint) to authenticated;
