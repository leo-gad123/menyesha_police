create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null unique,
  email text,
  province text not null default '',
  district text not null default '',
  sector text not null default '',
  avatar_url text,
  profile_completed boolean not null default false,
  language text not null default 'en' check (language in ('en', 'rw')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  district text not null,
  sector text not null,
  address text not null,
  phone text not null,
  latitude double precision not null,
  longitude double precision not null
);

insert into public.stations (id, name, district, sector, address, phone, latitude, longitude)
values
  ('00000000-0000-4000-8000-000000000001', 'Kacyiru Police Station', 'Gasabo', 'Kacyiru', 'Gasabo District, Kacyiru Sector, Rwanda', '113', -1.9438, 30.0905),
  ('00000000-0000-4000-8000-000000000002', 'Kicukiro Police Station', 'Kicukiro', 'Kicukiro', 'Kicukiro District, Kicukiro Sector, Rwanda', '113', -1.9873, 30.1032),
  ('00000000-0000-4000-8000-000000000003', 'Nyarugenge Police Station', 'Nyarugenge', 'Nyarugenge', 'Nyarugenge District, Nyarugenge Sector, Rwanda', '113', -1.9536, 30.0588),
  ('00000000-0000-4000-8000-000000000004', 'Burera District Police Station', 'Burera', 'Butaro', 'Burera District, Butaro Sector, Rwanda', '113', -1.4582, 29.8332),
  ('00000000-0000-4000-8000-000000000005', 'Gakenke District Police Station', 'Gakenke', 'Gakenke', 'Gakenke District, Gakenke Sector, Rwanda', '113', -1.7004, 29.7831),
  ('00000000-0000-4000-8000-000000000006', 'Gicumbi District Police Station', 'Gicumbi', 'Byumba', 'Gicumbi District, Byumba Sector, Rwanda', '113', -1.5791, 30.1049),
  ('00000000-0000-4000-8000-000000000007', 'Musanze District Police Station', 'Musanze', 'Muhoza', 'Musanze District, Muhoza Sector, Rwanda', '113', -1.4989, 29.6347),
  ('00000000-0000-4000-8000-000000000008', 'Rulindo District Police Station', 'Rulindo', 'Base', 'Rulindo District, Base Sector, Rwanda', '113', -1.7622, 30.0491),
  ('00000000-0000-4000-8000-000000000009', 'Gisagara District Police Station', 'Gisagara', 'Ndora', 'Gisagara District, Ndora Sector, Rwanda', '113', -2.5221, 29.8324),
  ('00000000-0000-4000-8000-000000000010', 'Huye District Police Station', 'Huye', 'Huye', 'Huye District, Huye Sector, Rwanda', '113', -2.5967, 29.7394),
  ('00000000-0000-4000-8000-000000000011', 'Kamonyi District Police Station', 'Kamonyi', 'Runda', 'Kamonyi District, Runda Sector, Rwanda', '113', -1.9887, 29.8214),
  ('00000000-0000-4000-8000-000000000012', 'Muhanga District Police Station', 'Muhanga', 'Nyamabuye', 'Muhanga District, Nyamabuye Sector, Rwanda', '113', -2.0845, 29.7569),
  ('00000000-0000-4000-8000-000000000013', 'Nyamagabe District Police Station', 'Nyamagabe', 'Gasaka', 'Nyamagabe District, Gasaka Sector, Rwanda', '113', -2.4628, 29.4501),
  ('00000000-0000-4000-8000-000000000014', 'Nyanza District Police Station', 'Nyanza', 'Busasamana', 'Nyanza District, Busasamana Sector, Rwanda', '113', -2.3514, 29.7509),
  ('00000000-0000-4000-8000-000000000015', 'Nyaruguru District Police Station', 'Nyaruguru', 'Ngoma', 'Nyaruguru District, Ngoma Sector, Rwanda', '113', -2.5489, 29.6031),
  ('00000000-0000-4000-8000-000000000016', 'Ruhango District Police Station', 'Ruhango', 'Ruhango', 'Ruhango District, Ruhango Sector, Rwanda', '113', -2.1583, 29.7801),
  ('00000000-0000-4000-8000-000000000017', 'Bugesera District Police Station', 'Bugesera', 'Nyamata', 'Bugesera District, Nyamata Sector, Rwanda', '113', -2.2091, 30.1665),
  ('00000000-0000-4000-8000-000000000018', 'Gatsibo District Police Station', 'Gatsibo', 'Gatsibo', 'Gatsibo District, Gatsibo Sector, Rwanda', '113', -1.5912, 30.4318),
  ('00000000-0000-4000-8000-000000000019', 'Kayonza District Police Station', 'Kayonza', 'Mukarange', 'Kayonza District, Mukarange Sector, Rwanda', '113', -1.8804, 30.6211),
  ('00000000-0000-4000-8000-000000000020', 'Kirehe District Police Station', 'Kirehe', 'Kirehe', 'Kirehe District, Kirehe Sector, Rwanda', '113', -2.2797, 30.7088),
  ('00000000-0000-4000-8000-000000000021', 'Ngoma District Police Station', 'Ngoma', 'Kibungo', 'Ngoma District, Kibungo Sector, Rwanda', '113', -2.1595, 30.5424),
  ('00000000-0000-4000-8000-000000000022', 'Nyagatare District Police Station', 'Nyagatare', 'Nyagatare', 'Nyagatare District, Nyagatare Sector, Rwanda', '113', -1.2938, 30.3274),
  ('00000000-0000-4000-8000-000000000023', 'Rwamagana District Police Station', 'Rwamagana', 'Kigabiro', 'Rwamagana District, Kigabiro Sector, Rwanda', '113', -1.9486, 30.4347),
  ('00000000-0000-4000-8000-000000000024', 'Karongi District Police Station', 'Karongi', 'Bwishyura', 'Karongi District, Bwishyura Sector, Rwanda', '113', -2.0697, 29.3498),
  ('00000000-0000-4000-8000-000000000025', 'Ngororero District Police Station', 'Ngororero', 'Ngororero', 'Ngororero District, Ngororero Sector, Rwanda', '113', -1.8621, 29.6218),
  ('00000000-0000-4000-8000-000000000026', 'Nyabihu District Police Station', 'Nyabihu', 'Mukamira', 'Nyabihu District, Mukamira Sector, Rwanda', '113', -1.6597, 29.5123),
  ('00000000-0000-4000-8000-000000000027', 'Nyamasheke District Police Station', 'Nyamasheke', 'Kagano', 'Nyamasheke District, Kagano Sector, Rwanda', '113', -2.3198, 29.1513),
  ('00000000-0000-4000-8000-000000000028', 'Rubavu District Police Station', 'Rubavu', 'Gisenyi', 'Rubavu District, Gisenyi Sector, Rwanda', '113', -1.6779, 29.2601),
  ('00000000-0000-4000-8000-000000000029', 'Rusizi District Police Station', 'Rusizi', 'Kamembe', 'Rusizi District, Kamembe Sector, Rwanda', '113', -2.4846, 29.0032),
  ('00000000-0000-4000-8000-000000000030', 'Rutsiro District Police Station', 'Rutsiro', 'Mushonyi', 'Rutsiro District, Mushonyi Sector, Rwanda', '113', -1.9298, 29.3194)
on conflict (id) do nothing;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  citizen_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('theft', 'robbery', 'road_accident', 'violence', 'suspicious_activity', 'missing_person', 'public_disturbance', 'property_damage', 'other')),
  timing text not null check (timing in ('now', 'previously')),
  description text not null check (char_length(description) between 25 and 1200),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location_label text,
  district text,
  sector text,
  priority text not null check (priority in ('minor', 'important', 'high')),
  status text not null default 'submitted' check (status in ('submitted', 'received', 'under_verification', 'verified', 'officer_assigned', 'action_in_progress', 'resolved', 'rejected')),
  station_id uuid references public.stations (id) on delete set null,
  officer_name text,
  credits_awarded integer,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.report_timeline (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  status text not null,
  title text not null,
  message text not null,
  actor text not null default 'system' check (actor in ('citizen', 'system', 'police')),
  created_at timestamptz not null default now()
);

create table public.report_photos (
  id uuid primary key,
  report_id uuid not null references public.reports (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null,
  width integer,
  height integer,
  file_name text not null,
  created_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null check (category in ('security', 'community', 'advisory')),
  priority text not null check (priority in ('info', 'warning', 'critical')),
  published_at timestamptz not null default now(),
  pinned boolean not null default false,
  published boolean not null default false
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  type text not null check (type in ('report_update', 'reward', 'security', 'system')),
  report_id uuid references public.reports (id) on delete set null,
  read_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.reward_policy (
  id integer primary key default 1 check (id = 1),
  conversion_rate numeric,
  minimum_redemption integer not null default 50 check (minimum_redemption > 0),
  policy jsonb not null default '{"minor":0,"important":0,"high":0,"duplicate":0}'::jsonb,
  monthly_processing_note text not null default 'The reward policy is awaiting administrator configuration.',
  updated_at timestamptz not null default now()
);

insert into public.reward_policy (id)
values (1)
on conflict (id) do nothing;

create table public.reward_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('report_reward', 'redemption', 'adjustment', 'monthly_reward')),
  credits integer not null check (credits <> 0),
  status text not null check (status in ('pending', 'credited', 'redeemed', 'paid', 'rejected')),
  report_id uuid references public.reports (id) on delete set null,
  description text not null,
  amount_rwf numeric,
  created_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android', 'web', 'unknown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token)
);

create index reports_citizen_created_idx on public.reports (citizen_id, created_at desc);
create index report_timeline_report_created_idx on public.report_timeline (report_id, created_at);
create index report_photos_report_idx on public.report_photos (report_id);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index reward_transactions_user_created_idx on public.reward_transactions (user_id, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger user_settings_set_updated_at
before update on public.user_settings
for each row execute function public.set_updated_at();

create trigger push_tokens_set_updated_at
before update on public.push_tokens
for each row execute function public.set_updated_at();

create function public.handle_new_auth_user()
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
    coalesce(new.phone, ''),
    nullif(new.raw_user_meta_data ->> 'email', ''),
    coalesce(new.raw_user_meta_data ->> 'province', ''),
    coalesce(new.raw_user_meta_data ->> 'district', ''),
    coalesce(new.raw_user_meta_data ->> 'sector', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.phone is distinct from old.phone
    or new.created_at is distinct from old.created_at then
    raise exception 'Phone number and verification status can only be changed through Supabase Auth';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_fields
before update on public.profiles
for each row execute function public.protect_profile_fields();

create function public.set_report_reference()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.reference := 'MN-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(new.id::text, '-', ''), 1, 8));
  return new;
end;
$$;

create trigger reports_set_reference
before insert on public.reports
for each row execute function public.set_report_reference();

create trigger reports_set_updated_at
before update on public.reports
for each row execute function public.set_updated_at();

create function public.add_report_timeline_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.report_timeline (report_id, status, title, message, actor)
    values (new.id, new.status, 'Report submitted', 'Your report was submitted successfully.', 'citizen');
    insert into public.notifications (user_id, title, body, type, report_id, data)
    values (
      new.citizen_id,
      'Report submitted',
      'Your report was submitted successfully.',
      'report_update',
      new.id,
      jsonb_build_object('reportId', new.id)
    );
  elsif new.status is distinct from old.status then
    insert into public.report_timeline (report_id, status, title, message, actor)
    values (new.id, new.status, initcap(replace(new.status, '_', ' ')), 'Your report status has been updated.', 'police');
    insert into public.notifications (user_id, title, body, type, report_id, data)
    values (
      new.citizen_id,
      'Report status updated',
      'Your report status is now ' || initcap(replace(new.status, '_', ' ')) || '.',
      'report_update',
      new.id,
      jsonb_build_object('reportId', new.id, 'status', new.status)
    );
  end if;
  return new;
end;
$$;

create trigger reports_add_timeline
after insert or update of status on public.reports
for each row execute function public.add_report_timeline_event();

create function public.create_report(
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
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  insert into public.reports (
    citizen_id, category, timing, description, latitude, longitude,
    location_label, district, sector, priority, station_id
  )
  values (
    auth.uid(), p_category, p_timing, p_description, p_latitude, p_longitude,
    p_location_label,
    p_district,
    p_sector,
    case
      when p_category in ('robbery', 'violence') then 'high'
      when p_timing = 'now' and p_category in ('road_accident', 'suspicious_activity', 'missing_person') then 'high'
      when p_category in ('road_accident', 'suspicious_activity', 'missing_person')
        or (p_timing = 'now' and p_category in ('theft', 'public_disturbance', 'property_damage', 'other'))
        then 'important'
      else 'minor'
    end,
    p_station_id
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

create function public.request_reward_redemption(p_credits integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_available integer;
  v_minimum integer;
  v_rate numeric;
  v_transaction public.reward_transactions%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_credits is null or p_credits <= 0 then
    raise exception 'Enter a valid number of credits';
  end if;

  select conversion_rate, minimum_redemption
  into v_rate, v_minimum
  from public.reward_policy
  where id = 1;

  if v_rate is null then
    raise exception 'Reward conversion is not configured';
  end if;
  if p_credits < v_minimum then
    raise exception 'The minimum redemption is % credits', v_minimum;
  end if;

  perform 1
  from public.profiles
  where id = v_user_id
  for update;

  select coalesce(sum(
    case
      when credits > 0 and status in ('credited', 'paid') then credits
      when credits < 0 and status in ('pending', 'credited', 'paid', 'redeemed') then credits
      else 0
    end
  ), 0)::integer
  into v_available
  from public.reward_transactions
  where user_id = v_user_id;

  if p_credits > v_available then
    raise exception 'You do not have enough available credits';
  end if;

  insert into public.reward_transactions (
    user_id, type, credits, status, description, amount_rwf
  )
  values (
    v_user_id, 'redemption', -p_credits, 'pending',
    'Reward payout request for ' || p_credits || ' credits',
    round(p_credits * v_rate)
  )
  returning * into v_transaction;

  insert into public.notifications (user_id, title, body, type, data)
  values (
    v_user_id,
    'Reward request received',
    'Your reward payout request has been submitted for review.',
    'reward',
    jsonb_build_object('transactionId', v_transaction.id)
  );

  return to_jsonb(v_transaction);
end;
$$;

grant execute on function public.create_report(text, text, text, double precision, double precision, text, text, text, uuid, jsonb) to authenticated;
grant execute on function public.request_reward_redemption(integer) to authenticated;
revoke all on function public.create_report(text, text, text, double precision, double precision, text, text, text, uuid, jsonb) from public, anon;
revoke all on function public.request_reward_redemption(integer) from public, anon;

alter table public.profiles enable row level security;
alter table public.stations enable row level security;
alter table public.reports enable row level security;
alter table public.report_timeline enable row level security;
alter table public.report_photos enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;
alter table public.reward_policy enable row level security;
alter table public.reward_transactions enable row level security;
alter table public.user_settings enable row level security;
alter table public.push_tokens enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.stations, public.announcements, public.reward_policy to authenticated;
grant select, update (full_name, email, province, district, sector, avatar_url, profile_completed, language)
  on public.profiles to authenticated;
grant select on public.reports, public.report_timeline, public.report_photos,
  public.reward_transactions to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update on public.user_settings, public.push_tokens to authenticated;

create policy "Profiles can be read by their owner" on public.profiles
for select to authenticated using (id = (select auth.uid()));
create policy "Profiles can be updated by their owner" on public.profiles
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Stations are readable by authenticated users" on public.stations
for select to authenticated using (true);

create policy "Citizens can read their own reports" on public.reports
for select to authenticated using (citizen_id = (select auth.uid()));
create policy "Citizens can create their own reports" on public.reports
for insert to authenticated with check (citizen_id = (select auth.uid()) and status = 'submitted');

create policy "Citizens can read timelines for their own reports" on public.report_timeline
for select to authenticated using (
  exists (select 1 from public.reports r where r.id = report_id and r.citizen_id = (select auth.uid()))
);

create policy "Citizens can read photos for their own reports" on public.report_photos
for select to authenticated using (
  exists (select 1 from public.reports r where r.id = report_id and r.citizen_id = (select auth.uid()))
);
create policy "Citizens can add photos to their own reports" on public.report_photos
for insert to authenticated with check (
  exists (select 1 from public.reports r where r.id = report_id and r.citizen_id = (select auth.uid()))
);

create policy "Published announcements are readable" on public.announcements
for select to authenticated using (published);

create policy "Users can read their own notifications" on public.notifications
for select to authenticated using (user_id = (select auth.uid()));
create policy "Users can mark their own notifications read" on public.notifications
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Reward policy is readable" on public.reward_policy
for select to authenticated using (true);
create policy "Users can read their own reward transactions" on public.reward_transactions
for select to authenticated using (user_id = (select auth.uid()));

create policy "Users can manage their own settings" on public.user_settings
for all to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users can manage their own push tokens" on public.push_tokens
for all to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-evidence', 'report-evidence', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "Citizens can upload their own report evidence" on storage.objects
for insert to authenticated with check (
  bucket_id = 'report-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "Citizens can read their own report evidence" on storage.objects
for select to authenticated using (
  bucket_id = 'report-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "Citizens can delete their own report evidence" on storage.objects
for delete to authenticated using (
  bucket_id = 'report-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text
);
