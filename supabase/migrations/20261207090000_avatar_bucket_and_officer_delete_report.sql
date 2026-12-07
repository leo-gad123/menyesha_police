begin;

-- Avatar storage bucket (public read, owner write)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar" on storage.objects
for update to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar" on storage.objects
for delete to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable" on storage.objects
for select to public
using (bucket_id = 'avatars');

-- Allow officers to delete reports assigned to them (for false/spam handling per workflow).
create or replace function public.officer_delete_assigned_report(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_officer_id uuid;
  v_report public.reports%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select id into v_officer_id
  from public.officers
  where auth_user_id = auth.uid() and account_status = 'active';
  if v_officer_id is null then
    raise exception 'An active officer account is required';
  end if;

  select * into v_report
  from public.reports
  where id = p_report_id and officer_id = v_officer_id
  for update;
  if not found then
    raise exception 'Assigned report not found';
  end if;

  insert into public.admin_audit_logs (
    actor_id, action, entity, entity_id, before_data, after_data
  )
  values (
    auth.uid(),
    'officer_delete_report',
    'reports',
    p_report_id::text,
    to_jsonb(v_report) - array['description', 'latitude', 'longitude', 'location_label'],
    null
  );

  delete from public.reports where id = p_report_id;
end;
$$;

revoke all on function public.officer_delete_assigned_report(uuid) from public, anon;
grant execute on function public.officer_delete_assigned_report(uuid) to authenticated;

commit;
