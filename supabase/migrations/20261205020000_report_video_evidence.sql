begin;

-- Allow short video evidence alongside photos on the existing evidence table.
alter table public.report_photos
  add column if not exists media_type text not null default 'photo';
alter table public.report_photos
  drop constraint if exists report_photos_media_type_check;
alter table public.report_photos
  add constraint report_photos_media_type_check
  check (media_type in ('photo', 'video'));

alter table public.report_photos
  add column if not exists duration_seconds numeric;
alter table public.report_photos
  drop constraint if exists report_photos_duration_check;
alter table public.report_photos
  add constraint report_photos_duration_check
  check (duration_seconds is null or (duration_seconds >= 0 and duration_seconds <= 30));

-- The bucket previously only accepted images. Allow common video containers and
-- raise the size limit so a compressed 30-second clip fits.
update storage.buckets
set
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
    'image/avif', 'image/gif', 'image/bmp', 'image/tiff',
    'video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v', 'video/3gpp', 'video/3gpp2'
  ],
  file_size_limit = 104857600
where id = 'report-evidence';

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
  v_media_type text;
  v_duration numeric;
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

    v_media_type := case when v_photo ->> 'media_type' = 'video' then 'video' else 'photo' end;
    v_duration := nullif(v_photo ->> 'duration_seconds', '')::numeric;

    if v_media_type = 'video' then
      if v_duration is not null and v_duration < 0 then
        raise exception 'Video evidence has an invalid duration';
      end if;
      if v_duration is not null and v_duration > 30 then
        raise exception 'Video evidence must be 30 seconds or shorter';
      end if;
    else
      v_duration := null;
    end if;

    insert into public.report_photos (
      report_id, storage_path, mime_type, width, height, file_name, media_type, duration_seconds
    )
    values (
      v_report_id,
      v_photo ->> 'storage_path',
      v_photo ->> 'mime_type',
      nullif(v_photo ->> 'width', '')::integer,
      nullif(v_photo ->> 'height', '')::integer,
      v_photo ->> 'file_name',
      v_media_type,
      v_duration
    );
  end loop;

  return v_report_id;
end;
$$;

grant execute on function public.create_report(text, text, text, double precision, double precision, text, text, text, uuid, jsonb) to authenticated;
revoke all on function public.create_report(text, text, text, double precision, double precision, text, text, text, uuid, jsonb) from public, anon;

commit;
