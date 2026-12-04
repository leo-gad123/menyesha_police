begin;

alter table public.profiles
  add column if not exists account_status text not null default 'active';
alter table public.profiles
  drop constraint if exists profiles_language_check;
alter table public.profiles
  add constraint profiles_language_check check (language in ('en', 'rw', 'sw'));
alter table public.profiles
  add constraint profiles_account_status_check check (account_status in ('active', 'suspended'));

alter table public.stations
  add column if not exists active boolean not null default true,
  add column if not exists email text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.reports
  add column if not exists officer_id uuid;
alter table public.report_timeline
  add column if not exists actor_id uuid references auth.users (id) on delete set null;
alter table public.reward_policy
  add column if not exists monthly_credit_limit integer;
alter table public.announcements
  add column if not exists title_rw text,
  add column if not exists title_sw text,
  add column if not exists body_rw text,
  add column if not exists body_sw text,
  add column if not exists audience text not null default 'citizens',
  add column if not exists target_station_id uuid,
  add column if not exists source_language text not null default 'en';

create table if not exists public.admin_memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('super_admin', 'system_admin', 'operations_admin', 'finance_admin')),
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_role_permissions (
  role text not null check (role in ('super_admin', 'system_admin', 'operations_admin', 'finance_admin')),
  permission text not null,
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (role, permission)
);

insert into public.admin_role_permissions (role, permission, enabled)
select role_name, permission_name, role_name = 'super_admin'
from unnest(array[
  'super_admin', 'system_admin', 'operations_admin', 'finance_admin'
]) as roles(role_name)
cross join unnest(array[
  'dashboard.view', 'reports.view', 'reports.manage', 'reports.assign',
  'stations.view', 'stations.manage', 'officers.view', 'officers.manage',
  'citizens.view', 'citizens.manage', 'finance.view', 'finance.manage',
  'analytics.view', 'announcements.manage', 'settings.manage',
  'admins.manage', 'audit.view'
]) as permissions(permission_name)
on conflict (role, permission) do nothing;

update public.admin_role_permissions set enabled = true
where
  (role = 'system_admin' and permission in (
    'dashboard.view', 'reports.view', 'reports.manage', 'reports.assign',
    'stations.view', 'stations.manage', 'officers.view', 'officers.manage',
    'citizens.view', 'citizens.manage', 'analytics.view', 'announcements.manage',
    'settings.manage', 'admins.manage', 'audit.view'
  ))
  or (role = 'operations_admin' and permission in (
    'dashboard.view', 'reports.view', 'reports.manage', 'reports.assign',
    'stations.view', 'stations.manage', 'officers.view', 'officers.manage',
    'citizens.view', 'analytics.view', 'announcements.manage'
  ))
  or (role = 'finance_admin' and permission in (
    'dashboard.view', 'finance.view', 'finance.manage', 'analytics.view'
  ));

create table if not exists public.officers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text,
  badge_number text not null unique,
  rank text not null,
  station_id uuid references public.stations (id) on delete set null,
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reports
  add constraint reports_officer_id_fkey
  foreign key (officer_id) references public.officers (id) on delete set null;
alter table public.announcements
  add constraint announcements_target_station_id_fkey
  foreign key (target_station_id) references public.stations (id) on delete set null;
alter table public.announcements
  add constraint announcements_audience_check
  check (audience in ('citizens', 'officers', 'all', 'station'));
alter table public.announcements
  add constraint announcements_source_language_check
  check (source_language in ('en', 'rw', 'sw'));
alter table public.reward_policy
  add constraint reward_policy_monthly_credit_limit_check
  check (monthly_credit_limit is null or monthly_credit_limit > 0);

create table if not exists public.station_jurisdictions (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.stations (id) on delete cascade,
  district text not null,
  sector text,
  created_at timestamptz not null default now()
);
create unique index if not exists station_jurisdictions_area_uidx
  on public.station_jurisdictions (lower(district), coalesce(lower(sector), ''));
create index if not exists station_jurisdictions_station_idx
  on public.station_jurisdictions (station_id);

insert into public.station_jurisdictions (station_id, district)
select s.id, s.district
from public.stations s
where s.active
on conflict do nothing;

create table if not exists public.incident_categories (
  key text primary key,
  label_en text not null,
  label_rw text not null,
  label_sw text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.incident_categories (key, label_en, label_rw, label_sw, sort_order)
values
  ('theft', 'Theft', 'Ubujura', 'Wizi', 1),
  ('robbery', 'Robbery', 'Kwambura', 'Ujambazi', 2),
  ('road_accident', 'Road accident', 'Impanuka yo mu muhanda', 'Ajali ya barabarani', 3),
  ('violence', 'Violence', 'Ihohoterwa', 'Vurugu', 4),
  ('suspicious_activity', 'Suspicious activity', 'Igikorwa giteye amakenga', 'Shughuli ya kutiliwa shaka', 5),
  ('missing_person', 'Missing person', 'Umuntu wabuze', 'Mtu aliyepotea', 6),
  ('public_disturbance', 'Public disturbance', 'Guhungabanya umutekano', 'Usumbufu wa umma', 7),
  ('property_damage', 'Property damage', 'Kwangiza ibintu', 'Uharibifu wa mali', 8),
  ('other', 'Other', 'Ibindi', 'Nyingine', 9)
on conflict (key) do nothing;

create table if not exists public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.reward_transactions (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount_rwf numeric not null check (amount_rwf > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_note text,
  decided_by uuid references auth.users (id) on delete set null,
  requested_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists payout_requests_status_created_idx
  on public.payout_requests (status, requested_at desc);

insert into public.payout_requests (transaction_id, user_id, amount_rwf, requested_at)
select rt.id, rt.user_id, abs(rt.amount_rwf), rt.created_at
from public.reward_transactions rt
where rt.type = 'redemption' and rt.credits < 0 and rt.amount_rwf > 0
on conflict (transaction_id) do nothing;

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_actor_created_idx
  on public.admin_audit_logs (actor_id, created_at desc);
create index if not exists admin_audit_entity_created_idx
  on public.admin_audit_logs (entity, created_at desc);

create or replace function public.admin_can(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_memberships m
    where m.user_id = auth.uid()
      and m.active
      and (
        m.role = 'super_admin'
        or exists (
          select 1
          from public.admin_role_permissions rp
          where rp.role = m.role
            and rp.permission = p_permission
            and rp.enabled
        )
      )
  );
$$;

create or replace function public.admin_get_my_permissions()
returns table (permission text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select rp.permission
  from public.admin_memberships m
  join public.admin_role_permissions rp on rp.role = m.role
  where m.user_id = auth.uid()
    and m.active
    and rp.enabled;
$$;

create or replace function public.admin_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not public.admin_can('dashboard.view') then
    raise exception 'Permission denied';
  end if;

  select jsonb_build_object(
    'citizens', (
      select count(*)
      from public.profiles p
      where not exists (
        select 1 from public.admin_memberships m where m.user_id = p.id
      )
      and not exists (
        select 1 from public.officers o where o.auth_user_id = p.id
      )
    ),
    'stations', (select count(*) from public.stations where active),
    'officers', (select count(*) from public.officers where account_status = 'active'),
    'reports', (select count(*) from public.reports),
    'pendingReports', (
      select count(*) from public.reports
      where status in ('submitted', 'received', 'under_verification')
    ),
    'verifiedReports', (
      select count(*) from public.reports
      where status in ('verified', 'officer_assigned', 'action_in_progress', 'resolved')
    ),
    'activeCases', (
      select count(*) from public.reports
      where status in ('officer_assigned', 'action_in_progress')
    ),
    'resolvedReports', (select count(*) from public.reports where status = 'resolved'),
    'rejectedReports', (select count(*) from public.reports where status = 'rejected'),
    'creditsOutstanding', case
      when public.admin_can('finance.view') then (
        select coalesce(sum(case
          when credits > 0 and status in ('credited', 'paid') then credits
          when credits < 0 and status in ('pending', 'credited', 'paid', 'redeemed') then credits
          else 0
        end), 0)
        from public.reward_transactions
      )
      else null
    end,
    'pendingPayouts', case
      when public.admin_can('finance.view') then (
        select count(*) from public.payout_requests where status = 'pending'
      )
      else null
    end
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.admin_analytics_summary(
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_daily jsonb;
  v_categories jsonb;
  v_stations jsonb;
  v_total bigint;
  v_verified bigint;
  v_resolved bigint;
  v_average_hours numeric;
begin
  if not public.admin_can('analytics.view') then
    raise exception 'Permission denied';
  end if;
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 365 then
    raise exception 'Choose a valid date range of 366 days or fewer';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('day', day_value, 'reports', report_count) order by day_value), '[]'::jsonb)
  into v_daily
  from (
    select series.day_value::date as day_value, count(r.id) as report_count
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as series(day_value)
    left join public.reports r
      on r.created_at >= series.day_value
      and r.created_at < series.day_value + interval '1 day'
    group by series.day_value
  ) daily;

  select coalesce(jsonb_agg(jsonb_build_object('category', category, 'reports', report_count) order by report_count desc), '[]'::jsonb)
  into v_categories
  from (
    select category, count(*) as report_count
    from public.reports
    where created_at >= p_from::timestamptz
      and created_at < (p_to + 1)::timestamptz
    group by category
  ) categories;

  select coalesce(jsonb_agg(jsonb_build_object(
    'station', coalesce(s.name, 'Unassigned'),
    'district', coalesce(s.district, 'Unassigned'),
    'reports', station_reports.report_count,
    'resolved', station_reports.resolved_count
  ) order by station_reports.report_count desc), '[]'::jsonb)
  into v_stations
  from (
    select station_id, count(*) as report_count,
      count(*) filter (where status = 'resolved') as resolved_count
    from public.reports
    where created_at >= p_from::timestamptz
      and created_at < (p_to + 1)::timestamptz
    group by station_id
  ) station_reports
  left join public.stations s on s.id = station_reports.station_id;

  select count(*),
    count(*) filter (where status in ('verified', 'officer_assigned', 'action_in_progress', 'resolved')),
    count(*) filter (where status = 'resolved'),
    avg(extract(epoch from (updated_at - created_at)) / 3600.0) filter (where status = 'resolved')
  into v_total, v_verified, v_resolved, v_average_hours
  from public.reports
  where created_at >= p_from::timestamptz
    and created_at < (p_to + 1)::timestamptz;

  return jsonb_build_object(
    'dailyReports', v_daily,
    'categories', v_categories,
    'stations', v_stations,
    'totalReports', v_total,
    'verificationRate', case when v_total = 0 then 0 else round(v_verified * 100.0 / v_total, 1) end,
    'resolutionRate', case when v_total = 0 then 0 else round(v_resolved * 100.0 / v_total, 1) end,
    'averageResolutionHours', round(coalesce(v_average_hours, 0), 1)
  );
end;
$$;

create or replace function public.admin_write_audit(
  p_action text,
  p_entity text,
  p_entity_id text,
  p_before jsonb default null,
  p_after jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authenticated administrator required';
  end if;
  insert into public.admin_audit_logs (actor_id, action, entity, entity_id, before_data, after_data)
  values (auth.uid(), p_action, p_entity, p_entity_id, p_before, p_after);
end;
$$;

create or replace function public.audit_admin_table_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_id text;
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;
  if tg_op <> 'INSERT' then
    v_old := to_jsonb(old) - array['email', 'phone', 'description', 'latitude', 'longitude', 'location_label', 'avatar_url'];
  end if;
  if tg_op <> 'DELETE' then
    v_new := to_jsonb(new) - array['email', 'phone', 'description', 'latitude', 'longitude', 'location_label', 'avatar_url'];
    v_id := coalesce(v_new ->> 'id', v_new ->> 'key', v_new ->> 'station_id');
  else
    v_id := coalesce(v_old ->> 'id', v_old ->> 'key', v_old ->> 'station_id');
  end if;
  insert into public.admin_audit_logs (actor_id, action, entity, entity_id, before_data, after_data)
  values (auth.uid(), lower(tg_op), tg_table_name, v_id, v_old, v_new);
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.protect_last_super_admin()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  remaining_admins integer;
begin
  if tg_op = 'DELETE' then
    if old.role = 'super_admin' and old.active then
      perform pg_advisory_xact_lock(0, hashtext('menyesha_last_super_admin'));
      select count(*) into remaining_admins
      from public.admin_memberships
      where role = 'super_admin' and active and user_id <> old.user_id;
      if remaining_admins = 0 then
        raise exception 'The last active Super Admin cannot be deleted';
      end if;
    end if;
    return old;
  end if;

  if old.role = 'super_admin'
    and old.active
    and (new.role <> 'super_admin' or not new.active) then
    perform pg_advisory_xact_lock(0, hashtext('menyesha_last_super_admin'));
    select count(*) into remaining_admins
    from public.admin_memberships
    where role = 'super_admin' and active and user_id <> old.user_id;
    if remaining_admins = 0 then
      raise exception 'The last active Super Admin cannot be removed or deactivated';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.resolve_report_station(
  p_district text,
  p_sector text
)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select j.station_id
  from public.station_jurisdictions j
  join public.stations s on s.id = j.station_id and s.active
  where lower(j.district) = lower(trim(p_district))
    and (j.sector is null or lower(j.sector) = lower(trim(coalesce(p_sector, ''))))
  order by (j.sector is not null) desc
  limit 1;
$$;

create or replace function public.create_report(
  p_category text,
  p_timing text,
  p_description text,
  p_latitude double precision,
  p_longitude double precision,
  p_location_label text,
  p_district text,
  p_sector text,
  p_station_id uuid,
  p_photos jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_report_id uuid;
  v_photo jsonb;
  v_station_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not exists (
    select 1 from public.incident_categories c
    where c.key = p_category and c.active
  ) then
    raise exception 'This incident category is not available';
  end if;

  v_station_id := public.resolve_report_station(p_district, p_sector);

  insert into public.reports (
    citizen_id, category, timing, description, latitude, longitude,
    location_label, district, sector, priority, station_id
  )
  values (
    auth.uid(), p_category, p_timing, p_description, p_latitude, p_longitude,
    p_location_label, p_district, p_sector,
    case
      when p_category in ('robbery', 'violence') then 'high'
      when p_timing = 'now' and p_category in ('road_accident', 'suspicious_activity', 'missing_person') then 'high'
      when p_category in ('road_accident', 'suspicious_activity', 'missing_person')
        or (p_timing = 'now' and p_category in ('theft', 'public_disturbance', 'property_damage', 'other'))
        then 'important'
      else 'minor'
    end,
    v_station_id
  )
  returning id into v_report_id;

  for v_photo in select value from jsonb_array_elements(coalesce(p_photos, '[]'::jsonb))
  loop
    if split_part(v_photo ->> 'storage_path', '/', 1) <> auth.uid()::text then
      raise exception 'Evidence storage path does not belong to the authenticated user';
    end if;
    insert into public.report_photos (
      report_id, storage_path, mime_type, width, height, file_name
    )
    values (
      v_report_id,
      v_photo ->> 'storage_path',
      v_photo ->> 'mime_type',
      nullif(v_photo ->> 'width', '')::integer,
      nullif(v_photo ->> 'height', '')::integer,
      v_photo ->> 'file_name'
    );
  end loop;
  return v_report_id;
end;
$$;

create or replace function public.admin_review_report(
  p_report_id uuid,
  p_status text,
  p_rejection_reason text default null,
  p_station_id uuid default null,
  p_officer_id uuid default null,
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_report public.reports%rowtype;
  v_officer public.officers%rowtype;
  v_credit_amount integer;
  v_monthly_limit integer;
  v_monthly_credits integer;
begin
  if not public.admin_can('reports.manage') then
    raise exception 'Permission denied';
  end if;
  if p_status not in (
    'submitted', 'received', 'under_verification', 'verified',
    'officer_assigned', 'action_in_progress', 'resolved', 'rejected'
  ) then
    raise exception 'Invalid report status';
  end if;
  if p_status = 'rejected' and nullif(trim(p_rejection_reason), '') is null then
    raise exception 'A reason is required to reject a report';
  end if;
  if p_station_id is not null and not exists (
    select 1 from public.stations where id = p_station_id and active
  ) then
    raise exception 'The selected station is not active';
  end if;
  if p_officer_id is not null then
    select * into v_officer
    from public.officers
    where id = p_officer_id and account_status = 'active';
    if not found or p_station_id is null or v_officer.station_id <> p_station_id then
      raise exception 'The selected officer is not active at the selected station';
    end if;
  end if;

  select * into v_report
  from public.reports
  where id = p_report_id
  for update;
  if not found then
    raise exception 'Report not found';
  end if;

  update public.reports
  set status = p_status,
      rejection_reason = case when p_status = 'rejected' then trim(p_rejection_reason) else null end,
      station_id = p_station_id,
      officer_id = p_officer_id,
      officer_name = v_officer.full_name,
      updated_at = now()
  where id = p_report_id;

  if nullif(trim(p_message), '') is not null then
    insert into public.report_timeline (report_id, status, title, message, actor, actor_id)
    values (
      p_report_id,
      p_status,
      case when p_status = v_report.status then 'Additional information requested' else 'Police update' end,
      trim(p_message),
      'police',
      auth.uid()
    );
    insert into public.notifications (user_id, title, body, type, report_id, data)
    values (
      v_report.citizen_id,
      'Police update',
      trim(p_message),
      'report_update',
      p_report_id,
      jsonb_build_object('reportId', p_report_id, 'status', p_status)
    );
  end if;

  if p_status = 'verified' and v_report.status <> 'verified' and not exists (
    select 1 from public.reward_transactions
    where report_id = p_report_id and type = 'report_reward'
  ) then
    select coalesce((policy ->> v_report.priority)::integer, 0), monthly_credit_limit
    into v_credit_amount, v_monthly_limit
    from public.reward_policy
    where id = 1;

    if v_monthly_limit is not null then
      select coalesce(sum(credits), 0)::integer into v_monthly_credits
      from public.reward_transactions
      where user_id = v_report.citizen_id
        and credits > 0
        and status in ('pending', 'credited', 'paid')
        and created_at >= date_trunc('month', now());
      if v_monthly_credits + v_credit_amount > v_monthly_limit then
        v_credit_amount := 0;
      end if;
    end if;

    if v_credit_amount > 0 then
      insert into public.reward_transactions (
        user_id, type, credits, status, report_id, description
      )
      values (
        v_report.citizen_id,
        'report_reward',
        v_credit_amount,
        'pending',
        p_report_id,
        'Pending reward approval for verified report ' || v_report.reference
      );
    end if;
  end if;

  return p_report_id;
end;
$$;

create or replace function public.admin_decide_report_reward(
  p_transaction_id uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_transaction public.reward_transactions%rowtype;
  v_report_status text;
begin
  if not public.admin_can('finance.manage') then
    raise exception 'Permission denied';
  end if;
  select * into v_transaction
  from public.reward_transactions
  where id = p_transaction_id and type = 'report_reward'
  for update;
  if not found or v_transaction.status <> 'pending' then
    raise exception 'Pending report reward not found';
  end if;
  select status into v_report_status
  from public.reports
  where id = v_transaction.report_id;
  if p_approve and v_report_status not in (
    'verified', 'officer_assigned', 'action_in_progress', 'resolved'
  ) then
    raise exception 'Rewards can only be approved for verified reports';
  end if;

  update public.reward_transactions
  set status = case when p_approve then 'credited' else 'rejected' end,
      description = description || case
        when nullif(trim(p_note), '') is null then ''
        else ' — ' || trim(p_note)
      end
  where id = p_transaction_id;

  if p_approve then
    update public.reports set credits_awarded = v_transaction.credits
    where id = v_transaction.report_id;
  end if;
  insert into public.notifications (user_id, title, body, type, report_id, data)
  values (
    v_transaction.user_id,
    case when p_approve then 'Reward approved' else 'Reward request declined' end,
    case when p_approve then 'Credits have been added to your balance.' else coalesce(nullif(trim(p_note), ''), 'The reward request was not approved.') end,
    'reward',
    v_transaction.report_id,
    jsonb_build_object('transactionId', p_transaction_id)
  );
end;
$$;

create or replace function public.admin_decide_payout(
  p_payout_id uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payout public.payout_requests%rowtype;
begin
  if not public.admin_can('finance.manage') then
    raise exception 'Permission denied';
  end if;
  select * into v_payout
  from public.payout_requests
  where id = p_payout_id
  for update;
  if not found or v_payout.status <> 'pending' then
    raise exception 'Pending payout request not found';
  end if;

  update public.payout_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      decision_note = nullif(trim(p_note), ''),
      decided_by = auth.uid(),
      decided_at = now()
  where id = p_payout_id;

  if not p_approve then
    update public.reward_transactions
    set status = 'rejected',
        description = description || case
          when nullif(trim(p_note), '') is null then ''
          else ' — ' || trim(p_note)
        end
    where id = v_payout.transaction_id;
  end if;

  insert into public.notifications (user_id, title, body, type, data)
  values (
    v_payout.user_id,
    case when p_approve then 'Payout approved for processing' else 'Payout request declined' end,
    case
      when p_approve then 'Your payout request was approved. Funds are not transferred until a payment provider is configured.'
      else coalesce(nullif(trim(p_note), ''), 'Your payout request was not approved.')
    end,
    'reward',
    jsonb_build_object('payoutId', p_payout_id)
  );
end;
$$;

create or replace function public.admin_update_role_permission(
  p_role text,
  p_permission text,
  p_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_role text;
begin
  if not public.admin_can('settings.manage') then
    raise exception 'Permission denied';
  end if;
  select role into v_actor_role
  from public.admin_memberships
  where user_id = auth.uid() and active;
  if p_role not in ('super_admin', 'system_admin', 'operations_admin', 'finance_admin')
    or p_permission not in (
      'dashboard.view', 'reports.view', 'reports.manage', 'reports.assign',
      'stations.view', 'stations.manage', 'officers.view', 'officers.manage',
      'citizens.view', 'citizens.manage', 'finance.view', 'finance.manage',
      'analytics.view', 'announcements.manage', 'settings.manage',
      'admins.manage', 'audit.view'
    ) then
    raise exception 'Invalid role or permission';
  end if;
  if p_role = 'super_admin' then
    raise exception 'Super Admin permissions are fixed';
  end if;
  if p_permission = 'admins.manage' and v_actor_role <> 'super_admin' then
    raise exception 'Only a Super Admin can change Super Admin or administrator-management permissions';
  end if;
  update public.admin_role_permissions
  set enabled = p_enabled, updated_at = now()
  where role = p_role and permission = p_permission;
  if not found then
    raise exception 'Role permission not found';
  end if;
end;
$$;

create or replace function public.admin_decide_announcement(
  p_announcement_id uuid,
  p_publish boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.admin_can('announcements.manage') then
    raise exception 'Permission denied';
  end if;
  update public.announcements
  set published = p_publish,
      published_at = case when p_publish then now() else published_at end
  where id = p_announcement_id;
  if not found then
    raise exception 'Announcement not found';
  end if;
end;
$$;

create or replace function public.create_payout_request_for_transaction()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.type = 'redemption' and new.credits < 0 and new.status = 'pending' and new.amount_rwf > 0 then
    insert into public.payout_requests (transaction_id, user_id, amount_rwf, requested_at)
    values (new.id, new.user_id, new.amount_rwf, new.created_at)
    on conflict (transaction_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists reward_transactions_create_payout_request on public.reward_transactions;
create trigger reward_transactions_create_payout_request
after insert on public.reward_transactions
for each row execute function public.create_payout_request_for_transaction();

create or replace function public.broadcast_published_announcement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.published then
    if tg_op = 'UPDATE' and old.published then
      return new;
    end if;
    insert into public.notifications (user_id, title, body, type, data)
    select
      audience.user_id,
      case coalesce(p.language, 'en')
        when 'rw' then coalesce(new.title_rw, new.title)
        when 'sw' then coalesce(new.title_sw, new.title)
        else new.title
      end,
      case coalesce(p.language, 'en')
        when 'rw' then coalesce(new.body_rw, new.body)
        when 'sw' then coalesce(new.body_sw, new.body)
        else new.body
      end,
      'security',
      jsonb_build_object('announcementId', new.id)
    from (
      select p.id as user_id
      from public.profiles p
      where new.audience in ('citizens', 'all')
        and (
          new.audience = 'all'
          or (
            not exists (
              select 1 from public.admin_memberships m where m.user_id = p.id
            )
            and not exists (
              select 1 from public.officers o where o.auth_user_id = p.id
            )
          )
        )
      union
      select o.auth_user_id as user_id
      from public.officers o
      where o.auth_user_id is not null
        and o.account_status = 'active'
        and (
          new.audience in ('officers', 'all')
          or (new.audience = 'station' and o.station_id = new.target_station_id)
        )
    ) audience
    join public.profiles p on p.id = audience.user_id;
  end if;
  return new;
end;
$$;
drop trigger if exists announcements_broadcast_published on public.announcements;
create trigger announcements_broadcast_published
after insert or update of published on public.announcements
for each row execute function public.broadcast_published_announcement();

drop trigger if exists stations_audit on public.stations;
create trigger stations_audit after insert or update or delete on public.stations
for each row execute function public.audit_admin_table_change();
drop trigger if exists stations_set_updated_at on public.stations;
create trigger stations_set_updated_at before update on public.stations
for each row execute function public.set_updated_at();
drop trigger if exists officers_audit on public.officers;
create trigger officers_audit after insert or update or delete on public.officers
for each row execute function public.audit_admin_table_change();
drop trigger if exists officers_set_updated_at on public.officers;
create trigger officers_set_updated_at before update on public.officers
for each row execute function public.set_updated_at();
drop trigger if exists jurisdictions_audit on public.station_jurisdictions;
create trigger jurisdictions_audit after insert or update or delete on public.station_jurisdictions
for each row execute function public.audit_admin_table_change();
drop trigger if exists categories_audit on public.incident_categories;
create trigger categories_audit after insert or update or delete on public.incident_categories
for each row execute function public.audit_admin_table_change();
drop trigger if exists announcements_audit on public.announcements;
create trigger announcements_audit after insert or update or delete on public.announcements
for each row execute function public.audit_admin_table_change();
drop trigger if exists reports_admin_audit on public.reports;
create trigger reports_admin_audit after update on public.reports
for each row execute function public.audit_admin_table_change();
drop trigger if exists reward_transactions_admin_audit on public.reward_transactions;
create trigger reward_transactions_admin_audit after insert or update on public.reward_transactions
for each row execute function public.audit_admin_table_change();
drop trigger if exists payout_requests_admin_audit on public.payout_requests;
create trigger payout_requests_admin_audit after insert or update on public.payout_requests
for each row execute function public.audit_admin_table_change();
drop trigger if exists role_permissions_admin_audit on public.admin_role_permissions;
create trigger role_permissions_admin_audit after update on public.admin_role_permissions
for each row execute function public.audit_admin_table_change();
drop trigger if exists reward_policy_audit on public.reward_policy;
create trigger reward_policy_audit after update on public.reward_policy
for each row execute function public.audit_admin_table_change();

drop trigger if exists protect_last_super_admin on public.admin_memberships;
create trigger protect_last_super_admin
before update of role, active or delete on public.admin_memberships
for each row execute function public.protect_last_super_admin();

alter table public.admin_memberships enable row level security;
alter table public.admin_role_permissions enable row level security;
alter table public.officers enable row level security;
alter table public.station_jurisdictions enable row level security;
alter table public.incident_categories enable row level security;
alter table public.payout_requests enable row level security;
alter table public.admin_audit_logs enable row level security;

drop policy if exists "Admins can read their own membership" on public.admin_memberships;
create policy "Admins can read their own membership" on public.admin_memberships
for select to authenticated
using (user_id = (select auth.uid()) or public.admin_can('admins.manage'));

drop policy if exists "Administrators can read role permissions" on public.admin_role_permissions;
create policy "Administrators can read role permissions" on public.admin_role_permissions
for select to authenticated
using (public.admin_can('settings.manage'));

drop policy if exists "Administrators can read officers" on public.officers;
create policy "Administrators can read officers" on public.officers
for select to authenticated
using (public.admin_can('officers.view'));
drop policy if exists "Authorized administrators can manage officers" on public.officers;
create policy "Authorized administrators can manage officers" on public.officers
for all to authenticated
using (public.admin_can('officers.manage'))
with check (public.admin_can('officers.manage'));

drop policy if exists "Authenticated users can read active categories" on public.incident_categories;
create policy "Authenticated users can read active categories" on public.incident_categories
for select to authenticated
using (active or public.admin_can('settings.manage'));
drop policy if exists "Authorized administrators can manage categories" on public.incident_categories;
create policy "Authorized administrators can manage categories" on public.incident_categories
for update to authenticated
using (public.admin_can('settings.manage'))
with check (public.admin_can('settings.manage'));

drop policy if exists "Administrators can read station jurisdictions" on public.station_jurisdictions;
create policy "Administrators can read station jurisdictions" on public.station_jurisdictions
for select to authenticated
using (public.admin_can('stations.view'));
drop policy if exists "Authorized administrators can manage station jurisdictions" on public.station_jurisdictions;
create policy "Authorized administrators can manage station jurisdictions" on public.station_jurisdictions
for all to authenticated
using (public.admin_can('stations.manage'))
with check (public.admin_can('stations.manage'));

drop policy if exists "Administrators can read all citizen profiles" on public.profiles;
create policy "Administrators can read all citizen profiles" on public.profiles
for select to authenticated
using (
  public.admin_can('citizens.view')
  and not exists (
    select 1 from public.admin_memberships m where m.user_id = profiles.id
  )
  and not exists (
    select 1 from public.officers o where o.auth_user_id = profiles.id
  )
);
drop policy if exists "Finance administrators can read reward recipients" on public.profiles;
create policy "Finance administrators can read reward recipients" on public.profiles
for select to authenticated
using (
  public.admin_can('finance.view')
  and exists (
    select 1 from public.reward_transactions rt where rt.user_id = profiles.id
  )
  and not exists (
    select 1 from public.admin_memberships m where m.user_id = profiles.id
  )
  and not exists (
    select 1 from public.officers o where o.auth_user_id = profiles.id
  )
);

drop policy if exists "Authorized administrators can manage stations" on public.stations;
create policy "Authorized administrators can manage stations" on public.stations
for all to authenticated
using (public.admin_can('stations.manage'))
with check (public.admin_can('stations.manage'));

drop policy if exists "Administrators can read all reports" on public.reports;
create policy "Administrators can read all reports" on public.reports
for select to authenticated
using (public.admin_can('reports.view'));
drop policy if exists "Administrators can read report timelines" on public.report_timeline;
create policy "Administrators can read report timelines" on public.report_timeline
for select to authenticated
using (public.admin_can('reports.view'));
drop policy if exists "Administrators can read report photos" on public.report_photos;
create policy "Administrators can read report photos" on public.report_photos
for select to authenticated
using (public.admin_can('reports.view'));

drop policy if exists "Administrators can read announcements" on public.announcements;
create policy "Administrators can read announcements" on public.announcements
for select to authenticated
using (public.admin_can('announcements.manage'));
drop policy if exists "Authorized administrators can create announcements" on public.announcements;
create policy "Authorized administrators can create announcements" on public.announcements
for insert to authenticated
with check (public.admin_can('announcements.manage'));
drop policy if exists "Authorized administrators can edit announcements" on public.announcements;
create policy "Authorized administrators can edit announcements" on public.announcements
for update to authenticated
using (public.admin_can('announcements.manage'))
with check (public.admin_can('announcements.manage'));

drop policy if exists "Finance administrators can read reward transactions" on public.reward_transactions;
create policy "Finance administrators can read reward transactions" on public.reward_transactions
for select to authenticated
using (public.admin_can('finance.view'));
drop policy if exists "Finance administrators can read payout requests" on public.payout_requests;
create policy "Finance administrators can read payout requests" on public.payout_requests
for select to authenticated
using (user_id = (select auth.uid()) or public.admin_can('finance.view'));

drop policy if exists "Authorized administrators can update reward policy" on public.reward_policy;
create policy "Authorized administrators can update reward policy" on public.reward_policy
for update to authenticated
using (public.admin_can('finance.manage'))
with check (public.admin_can('finance.manage'));

drop policy if exists "Authorized administrators can read audit logs" on public.admin_audit_logs;
create policy "Authorized administrators can read audit logs" on public.admin_audit_logs
for select to authenticated
using (public.admin_can('audit.view'));

drop policy if exists "Administrators can read protected report evidence" on storage.objects;
create policy "Administrators can read protected report evidence" on storage.objects
for select to authenticated
using (bucket_id = 'report-evidence' and public.admin_can('reports.view'));

grant select on public.admin_memberships, public.admin_role_permissions,
  public.officers, public.station_jurisdictions, public.incident_categories,
  public.payout_requests, public.admin_audit_logs to authenticated;
grant insert, update on public.stations, public.officers, public.station_jurisdictions,
  public.incident_categories, public.announcements to authenticated;
grant select, update on public.stations, public.incident_categories,
  public.reward_policy to authenticated;
grant select on public.profiles, public.reports, public.report_timeline,
  public.report_photos, public.reward_transactions, public.announcements to authenticated;

revoke all on function public.admin_can(text) from public, anon;
revoke all on function public.admin_get_my_permissions() from public, anon;
revoke all on function public.admin_dashboard_summary() from public, anon;
revoke all on function public.admin_analytics_summary(date, date) from public, anon;
revoke all on function public.admin_write_audit(text, text, text, jsonb, jsonb) from public, anon;
revoke all on function public.resolve_report_station(text, text) from public, anon;
revoke all on function public.admin_review_report(uuid, text, text, uuid, uuid, text) from public, anon;
revoke all on function public.admin_decide_report_reward(uuid, boolean, text) from public, anon;
revoke all on function public.admin_decide_payout(uuid, boolean, text) from public, anon;
revoke all on function public.admin_update_role_permission(text, text, boolean) from public, anon;
revoke all on function public.admin_decide_announcement(uuid, boolean) from public, anon;
grant execute on function public.admin_can(text) to authenticated;
grant execute on function public.admin_get_my_permissions() to authenticated;
grant execute on function public.admin_dashboard_summary() to authenticated;
grant execute on function public.admin_analytics_summary(date, date) to authenticated;
grant execute on function public.resolve_report_station(text, text) to authenticated;
grant execute on function public.admin_review_report(uuid, text, text, uuid, uuid, text) to authenticated;
grant execute on function public.admin_decide_report_reward(uuid, boolean, text) to authenticated;
grant execute on function public.admin_decide_payout(uuid, boolean, text) to authenticated;
grant execute on function public.admin_update_role_permission(text, text, boolean) to authenticated;
grant execute on function public.admin_decide_announcement(uuid, boolean) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reports'
    ) then
      alter publication supabase_realtime add table public.reports;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'announcements'
    ) then
      alter publication supabase_realtime add table public.announcements;
    end if;
  end if;
end;
$$;

commit;
