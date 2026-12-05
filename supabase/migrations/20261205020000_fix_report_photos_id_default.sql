begin;

-- report_photos.id was created without a default, but public.create_report()
-- inserts photo rows without supplying an id. As a result every report that
-- included photo evidence failed with a not-null violation on report_photos.id.
-- Give the column a generated default like the other tables.
alter table public.report_photos
  alter column id set default gen_random_uuid();

commit;
