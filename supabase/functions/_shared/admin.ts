import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ADMIN_DASHBOARD_ORIGIN') ?? 'http://localhost:5173',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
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
    return { response: jsonResponse({ error: 'Server Supabase configuration is incomplete.' }, 500) };
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return { response: jsonResponse({ error: 'Authentication required.' }, 401) };
  }
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return { response: jsonResponse({ error: 'A valid administrator session is required.' }, 401) };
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
    return { response: jsonResponse({ error: 'Unable to verify administrator permissions.' }, 500) };
  }
  if (!allowed || !membership?.active) {
    return { response: jsonResponse({ error: 'Permission denied.' }, 403) };
  }

  const service = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { admin: { actor: userData.user, role: membership.role, service } };
}

export function isJsonRequest(request: Request): boolean {
  return request.headers.get('content-type')?.includes('application/json') === true;
}
