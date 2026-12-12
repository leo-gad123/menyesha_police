import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

const DEFAULT_DASHBOARD_ORIGIN = 'http://localhost:5173';

/**
 * Secrets are frequently pasted with a trailing slash or a path. Browsers send
 * the bare origin in the `Origin` header, so normalise every configured value
 * before comparing.
 */
function normalizeOrigin(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.origin;
  } catch {
    return '';
  }
}

function getAllowedDashboardOrigins(): string[] {
  const configuredOrigins = [
    Deno.env.get('ADMIN_DASHBOARD_ORIGIN') ?? DEFAULT_DASHBOARD_ORIGIN,
    ...(Deno.env.get('ADMIN_DASHBOARD_ORIGINS') ?? '').split(','),
  ];
  return [...new Set(configuredOrigins.map(normalizeOrigin).filter(Boolean))];
}

export function corsHeadersForRequest(request: Request): Record<string, string> {
  const allowedOrigins = getAllowedDashboardOrigins();
  const requestOrigin = normalizeOrigin(request.headers.get('Origin') ?? '');
  const headers: Record<string, string> = {
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    headers['Access-Control-Allow-Origin'] = requestOrigin;
  } else if (requestOrigin) {
    // No CORS header means the browser blocks the response, which is the
    // intended result. Log it so the Edge Function logs show the mismatch.
    console.warn(
      `Blocked dashboard origin "${requestOrigin}". Allowed origins: ${allowedOrigins.join(', ') || '(none)'}.`,
    );
  }
  return headers;
}

export function getAdminDashboardRedirectUrl(): string {
  const origin =
    normalizeOrigin(Deno.env.get('ADMIN_DASHBOARD_ORIGIN') ?? '') ||
    getAllowedDashboardOrigins()[0] ||
    DEFAULT_DASHBOARD_ORIGIN;
  return new URL('/reset-password', origin).toString();
}

export function jsonResponse(body: unknown, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...(request ? corsHeadersForRequest(request) : {}), 'Content-Type': 'application/json' },
  });
}

export interface AdminRequest {
  actor: User;
  role: string;
  service: SupabaseClient;
}

export async function authorizeAdmin(
  request: Request,
  permission: string,
): Promise<{ admin: AdminRequest } | { response: Response }> {
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    return { response: jsonResponse({ error: 'Server Supabase configuration is incomplete.' }, 500, request) };
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return { response: jsonResponse({ error: 'Authentication required.' }, 401, request) };
  }
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return { response: jsonResponse({ error: 'A valid administrator session is required.' }, 401, request) };
  }

  const [{ data: allowed, error: permissionError }, { data: membership, error: membershipError }] =
    await Promise.all([
      userClient.rpc('admin_can', { p_permission: permission }),
      userClient
        .from('admin_memberships')
        .select('role, active')
        .eq('user_id', userData.user.id)
        .maybeSingle(),
    ]);
  if (permissionError || membershipError) {
    console.error('Unable to verify dashboard permissions:', permissionError ?? membershipError);
    return { response: jsonResponse({ error: 'Unable to verify administrator permissions.' }, 500, request) };
  }
  if (!allowed || !membership?.active) {
    return { response: jsonResponse({ error: 'Permission denied.' }, 403, request) };
  }

  const service = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { admin: { actor: userData.user, role: membership.role, service } };
}

export function isJsonRequest(request: Request): boolean {
  return request.headers.get('content-type')?.includes('application/json') === true;
}
