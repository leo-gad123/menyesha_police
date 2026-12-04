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
    coalesce(nullif(new.phone, ''), nullif(new.raw_user_meta_data ->> 'phone', '')),
    coalesce(new.email, nullif(new.raw_user_meta_data ->> 'email', '')),
    coalesce(new.raw_user_meta_data ->> 'province', ''),
    coalesce(new.raw_user_meta_data ->> 'district', ''),
    coalesce(new.raw_user_meta_data ->> 'sector', '')
  );
  return new;
end;
$$;
