-- Device push token registration for announcement notifications.
--
-- Tokens are registered through security-definer functions so a device that is
-- handed to another account cannot keep receiving the previous user's alerts.
-- The same physical device token is removed from every other account before it
-- is stored for the signed-in user.

create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_token text := btrim(p_token);
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if v_token = '' then
    raise exception 'Push token is required';
  end if;
  if p_platform not in ('ios', 'android', 'web', 'unknown') then
    raise exception 'Unsupported push platform: %', p_platform;
  end if;

  delete from public.push_tokens
  where token = v_token
    and user_id <> v_user_id;

  insert into public.push_tokens (user_id, token, platform)
  values (v_user_id, v_token, p_platform)
  on conflict (user_id, token) do update
    set platform = excluded.platform,
        updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  delete from public.push_tokens
  where user_id = v_user_id
    and token = btrim(p_token);
end;
$$;

grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- Returns the notification copy (already localized per recipient) together
-- with each recipient's device token for one announcement. Only the Edge
-- Function's service role may read push tokens through this function.
create or replace function public.announcement_push_recipients(p_announcement_id uuid)
returns table (user_id uuid, title text, body text, token text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select n.user_id, n.title, n.body, t.token
  from public.notifications n
  join public.push_tokens t on t.user_id = n.user_id
  where n.type = 'security'
    and n.data->>'announcementId' = p_announcement_id::text;
$$;

revoke all on function public.announcement_push_recipients(uuid) from public;
revoke all on function public.announcement_push_recipients(uuid) from anon, authenticated;
grant execute on function public.announcement_push_recipients(uuid) to service_role;
