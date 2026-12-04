# First Police Dashboard Administrator

1. Apply `migrations/20261204190000_police_admin_dashboard.sql` to the shared Supabase project after the existing application migrations.
2. Create the first administrator as an Auth user with a verified email and password. Do not assign an administrator role from the browser.
3. In the Supabase SQL Editor, replace the example email below with that exact account email and run the statement:

```sql
do $bootstrap$
declare
  target_user_id uuid;
begin
  select id
  into target_user_id
  from auth.users
  where lower(email) = lower('admin@example.com')
  limit 1;

  if target_user_id is null then
    raise exception 'No Auth user found for the supplied email';
  end if;

  insert into public.admin_memberships (user_id, role, active)
  values (target_user_id, 'super_admin', true)
  on conflict (user_id) do update
  set role = 'super_admin',
      active = true,
      updated_at = now();
end
$bootstrap$;
```

4. Configure `admin/.env` from `admin/.env.example` with the shared project URL and publishable key, then run `npm run admin:dev`.
5. Deploy the `admin-invite`, `admin-create-officer`, `admin-manage-membership`, and `admin-set-account-status` Edge Functions. Set `ADMIN_DASHBOARD_ORIGIN` to the production dashboard origin. The Supabase CLI/service-role key stays server-side and must never be added to either frontend environment file.

The browser dashboard uses only the Supabase publishable key; RLS, SQL permission checks, and Edge Functions enforce administrative access.
