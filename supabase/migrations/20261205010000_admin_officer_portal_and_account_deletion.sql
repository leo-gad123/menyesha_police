begin;

alter table public.profiles
  alter column phone drop not null;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, phone, email, province, district, sector)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(
      nullif(new.phone, ''),
      nullif(new.raw_user_meta_data ->> 'phone', ''),
      null
    ),
    coalesce(nullif(new.raw_user_meta_data ->> 'email', ''), new.email),
    coalesce(new.raw_user_meta_data ->> 'province', ''),
    coalesce(new.raw_user_meta_data ->> 'district', ''),
    coalesce(new.raw_user_meta_data ->> 'sector', '')
  );
  return new;
end;
$$;

drop policy if exists "Officers can read their own active profile" on public.officers;
create policy "Officers can read their own active profile" on public.officers
for select to authenticated
using (auth_user_id = (select auth.uid()) and account_status = 'active');

drop policy if exists "Officers can read assigned reports" on public.reports;
create policy "Officers can read assigned reports" on public.reports
for select to authenticated
using (
  exists (
    select 1
    from public.officers o
    where o.id = reports.officer_id
      and o.auth_user_id = (select auth.uid())
      and o.account_status = 'active'
  )
);

drop policy if exists "Officers can read timelines for assigned reports" on public.report_timeline;
create policy "Officers can read timelines for assigned reports" on public.report_timeline
for select to authenticated
using (
  exists (
    select 1
    from public.reports r
    join public.officers o on o.id = r.officer_id
    where r.id = report_timeline.report_id
      and o.auth_user_id = (select auth.uid())
      and o.account_status = 'active'
  )
);

drop policy if exists "Officers can read photos for assigned reports" on public.report_photos;
create policy "Officers can read photos for assigned reports" on public.report_photos
for select to authenticated
using (
  exists (
    select 1
    from public.reports r
    join public.officers o on o.id = r.officer_id
    where r.id = report_photos.report_id
      and o.auth_user_id = (select auth.uid())
      and o.account_status = 'active'
  )
);

drop policy if exists "Officers can read evidence for assigned reports" on storage.objects;
create policy "Officers can read evidence for assigned reports" on storage.objects
for select to authenticated
using (
  bucket_id = 'report-evidence'
  and exists (
    select 1
    from public.report_photos rp
    join public.reports r on r.id = rp.report_id
    join public.officers o on o.id = r.officer_id
    where rp.storage_path = storage.objects.name
      and o.auth_user_id = (select auth.uid())
      and o.account_status = 'active'
  )
);

create or replace function public.officer_update_assigned_report(
  p_report_id uuid,
  p_status text,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_officer_id uuid;
  v_report public.reports%rowtype;
  v_message text := nullif(trim(p_message), '');
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select id into v_officer_id
  from public.officers
  where auth_user_id = auth.uid()
    and account_status = 'active';
  if v_officer_id is null then
    raise exception 'An active officer account is required';
  end if;

  if p_status not in ('action_in_progress', 'resolved') then
    raise exception 'Officers can only mark a case in progress or resolved';
  end if;
  if v_message is null or char_length(v_message) < 3 or char_length(v_message) > 1000 then
    raise exception 'A decision note between 3 and 1000 characters is required';
  end if;

  select * into v_report
  from public.reports
  where id = p_report_id
    and officer_id = v_officer_id
  for update;
  if not found then
    raise exception 'This report is not assigned to your officer account';
  end if;
  if v_report.status not in ('officer_assigned', 'action_in_progress') then
    raise exception 'This assigned report is no longer open for officer updates';
  end if;

  update public.reports
  set status = p_status,
      updated_at = now()
  where id = p_report_id;

  insert into public.report_timeline (report_id, status, title, message, actor, actor_id)
  values (
    p_report_id,
    p_status,
    case when p_status = 'resolved' then 'Officer resolution' else 'Investigation update' end,
    v_message,
    'police',
    auth.uid()
  );

  insert into public.admin_audit_logs (actor_id, action, entity, entity_id, before_data, after_data)
  values (
    auth.uid(),
    'officer_decision',
    'reports',
    p_report_id::text,
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', p_status, 'message', v_message)
  );
end;
$$;

revoke all on function public.officer_update_assigned_report(uuid, text, text) from public, anon;
grant execute on function public.officer_update_assigned_report(uuid, text, text) to authenticated;

commit;
