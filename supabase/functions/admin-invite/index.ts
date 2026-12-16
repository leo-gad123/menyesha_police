import {
  authorizeAdmin,
  corsHeadersForRequest,
  getAdminDashboardRedirectUrl,
  isJsonRequest,
  jsonResponse,
} from '../_shared/admin.ts';

const roles = new Set([
  'super_admin',
  'system_admin',
  'operations_admin',
  'finance_admin',
]);

Deno.serve(async (request) => {
  const respond = (body: unknown, status = 200) => jsonResponse(body, status, request);
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersForRequest(request) });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return respond({ error: 'A JSON POST request is required.' }, 405);
  }

  const authorization = await authorizeAdmin(request, 'admins.manage');
  if ('response' in authorization) return authorization.response;
  const { actor, role: actorRole, service } = authorization.admin;

  let payload: { email?: unknown; role?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond({ error: 'Request body must be valid JSON.' }, 400);
  }
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const role = typeof payload.role === 'string' ? payload.role : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !roles.has(role)) {
    return respond({ error: 'Enter a valid email address and administrator role.' }, 400);
  }
  if ((role === 'super_admin' || role === 'system_admin') && actorRole !== 'super_admin') {
    return respond({ error: 'Only a Super Admin can invite a Super Admin or System Admin.' }, 403);
  }

  const { data: invited, error: inviteError } = await service.auth.admin.inviteUserByEmail(email, {
    redirectTo: getAdminDashboardRedirectUrl(),
  });
  if (inviteError) {
    const message = inviteError.message ?? '';
    if (/already (been )?(registered|exists)|already registered/i.test(message)) {
      return respond({ error: `A user account with the email ${email} already exists.` }, 409);
    }
    if (/rate limit/i.test(message)) {
      return respond(
        {
          error:
            'The Supabase email rate limit was reached while sending the invitation. Configure a custom SMTP provider in Supabase Auth or wait before retrying.',
        },
        429,
      );
    }
    if (/error sending (?:invite|invitation) email|failed to send.*email|smtp/i.test(message)) {
      return respond(
        {
          error:
            'Supabase could not send the invitation email. Check the SMTP provider and verified sender in Supabase Auth, then retry.',
        },
        502,
      );
    }
    return respond({ error: message || 'The invitation email could not be sent.' }, 400);
  }
  if (!invited.user) {
    return respond({ error: 'Invitation did not return a user record.' }, 502);
  }

  const { error: membershipError } = await service.from('admin_memberships').insert({
    user_id: invited.user.id,
    role,
    created_by: actor.id,
  });
  if (membershipError) {
    const { error: cleanupError } = await service.auth.admin.deleteUser(invited.user.id);
    if (cleanupError) {
      console.error('Could not remove an invited account after role provisioning failed:', cleanupError);
    }
    return respond({ error: 'The account invitation could not be assigned the requested role.' }, 500);
  }

  const { error: auditError } = await service.from('admin_audit_logs').insert({
    actor_id: actor.id,
    action: 'invite',
    entity: 'admin_memberships',
    entity_id: invited.user.id,
    after_data: { email, role },
  });
  if (auditError) {
    console.error('Administrator invitation audit record failed:', auditError);
    return respond({ error: 'Administrator was invited, but the audit record could not be written.' }, 500);
  }
  return respond({ userId: invited.user.id, email, role }, 201);
});
