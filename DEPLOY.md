# Deploying to Vercel

This repo contains two web frontends. Each one gets its **own Vercel project**
and its **own URL**, both connected to this same Git repository.

| Vercel project | App | Root Directory | Output |
| --- | --- | --- | --- |
| `menyesha-citizen` | Expo citizen app | *(repo root)* | `dist` |
| `menyesha-admin` | Vite admin dashboard | `admin` | `admin/dist` |

The build settings are committed in `vercel.json` and `admin/vercel.json`, so
you only need to set the Root Directory and environment variables in Vercel.

## 1. Push the repo

Vercel builds what is in Git. Commit and push first:

```powershell
git add .
git commit -m "Add Vercel deployment config"
git push
```

Do **not** commit `.env` files. They are already ignored

## 2. Create the citizen project

1. In Vercel: **Add New → Project → Import** this repository.
2. Leave **Root Directory** empty (repo root).
3. Framework Preset: **Other** (already set by `vercel.json`).
4. Add these Environment Variables for Production, Preview, and Development:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - optionally `EXPO_PUBLIC_EMERGENCY_NUMBER` and `EXPO_PUBLIC_POLICE_EMERGENCY_NUMBER`
5. Deploy. The URL becomes your citizen app.

`vercel.json` runs `npm run web:build` (`expo export --platform web`) and serves
`dist` with SPA fallback.

## 3. Create the admin project

1. Import the **same repository** again as a second Vercel project.
2. Set **Root Directory** to `admin`.
3. Framework Preset: **Other** (already set by `admin/vercel.json`).
4. Add these Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Deploy. The URL becomes your admin dashboard.

`admin/vercel.json` installs the root dependencies, runs the admin Vite build,
and serves `admin/dist` with SPA fallback. `admin/package.json` only delegates
to the scripts in the root `package.json`.

## 4. Update Supabase after the first deploy

Replace the example origins with your real Vercel URLs:

- **Authentication → URL Configuration → Redirect URLs**: add
  `https://<admin-project>.vercel.app/reset-password` (and the same path on your
  production domain, if you add one).
- Set the Edge Function secret `ADMIN_DASHBOARD_ORIGINS` to the admin origin,
  for example `https://<admin-project>.vercel.app`. No trailing slash. Use a
  comma-separated list if you also have a staging URL.
- If you invite officers, make sure `ADMIN_DASHBOARD_ORIGIN` or
  `ADMIN_DASHBOARD_ORIGINS` matches exactly what the admin project uses.

## Notes

- Vercel uses Node 22 because `package.json` declares `"node": ">=22.12.0"`.
- After changing environment variables, redeploy with **Deployments → Redeploy**
  and clear the build cache.
- Only the Supabase **publishable/anon** key belongs in either frontend. Never
  put a service-role key in Vercel frontend env vars.

## Push notifications for announcements

When a police administrator publishes an announcement, the admin dashboard
calls the `send-announcement-push` Edge Function. The function reads the
notification rows created by the database trigger and delivers them through the
Expo push service to every registered device in the announcement's audience.

1. Apply the new migration when you deploy the repo:

   ```powershell
   npx supabase db push
   ```

2. Link the mobile app to an EAS project once. This writes
   `expo.extra.eas.projectId` into `app.json`:

   ```powershell
   npx eas init
   ```

   If you prefer not to write it into `app.json`, set
   `EXPO_PUBLIC_EAS_PROJECT_ID` in the citizen app environment instead.

3. Deploy the push Edge Function:

   ```powershell
   npx supabase functions deploy send-announcement-push
   ```

   Like the other Edge Functions, this one checks `ADMIN_DASHBOARD_ORIGINS`, so
   make sure it includes the deployed admin dashboard origin.

4. Remote push notifications do **not** work inside Expo Go on Android (SDK 53
   and later). Build an installable preview APK to test on a real device:

   ```powershell
   npx eas build --profile preview --platform android
   ```

   Configure push credentials when EAS prompts for them (`eas credentials`), and
   rebuild after changing the notification icon or channel.

5. Install the build, sign in as a citizen, allow notifications, then publish an
   announcement from the admin dashboard. The announcement appears as a system
   notification even when the app is closed. Tapping it opens the in-app
   notifications list.

