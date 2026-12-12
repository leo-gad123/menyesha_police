# First Police Dashboard Administrator

1. Apply `migrations/20261204190000_police_admin_dashboard.sql` and then `migrations/20261205010000_admin_officer_portal_and_account_deletion.sql` to the shared Supabase project after the existing application migrations.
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
5. Add the dashboard's `/reset-password` URL to Supabase Authentication's allowed redirect URLs so invitation and recovery links can return to the dashboard.
6. Deploy all Edge Functions to the project in `admin/.env` with `npm run functions:deploy`. Set the `ADMIN_DASHBOARD_ORIGIN` secret to the primary dashboard origin and `ADMIN_DASHBOARD_ORIGINS` to a comma-separated list of every allowed origin (for example, production and local development). The values may contain a trailing slash, but the scheme and host must match the browser origin. Secrets apply immediately, without redeploying the functions.
7. To onboard officers and administrators, use the corresponding invitation forms in the dashboard. Supabase Auth sends a secure email link; each invitee sets their own password. Their role or officer profile is assigned server-side, and officers can view and update only cases assigned to them.

The browser dashboard uses only the Supabase publishable key; RLS, SQL permission checks, and Edge Functions enforce administrative access.

Deleting a citizen permanently deletes their Auth account, reports, evidence images, payout requests, and associated profile data. This action is restricted to users with the `citizens.manage` permission and cannot be undone.
