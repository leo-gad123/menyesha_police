import { authorizeAdmin, corsHeaders, isJsonRequest, jsonResponse } from '../_shared/admin.ts';

const roles = new Set([
  'super_admin',
  'system_admin',
  'operations_admin',
  'finance_admin',
]);

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return jsonResponse({ error: 'A JSON POST request is required.' }, 405);
  }
  const authorization = await authorizeAdmin(request, 'admins.manage');
  if ('response' in authorization) return authorization.response;
  const { actor, role: actorRole, service } = authorization.admin;

  let payload: { userId?: unknown; role?: unknown; active?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400);
  }
  const userId = typeof payload.userId === 'string' ? payload.userId : '';
  const role = typeof payload.role === 'string' ? payload.role : '';
  const active = payload.active;
  if (!userId || !roles.has(role) || typeof active !== 'boolean') {
    return jsonResponse({ error: 'Choose a valid administrator, role, and account status.' }, 400);
  }
  if (userId === actor.id && (!active || role !== actorRole)) {
    return jsonResponse({ error: 'You cannot deactivate or change your own administrator role.' }, 400);
  }
  if (
    actorRole !== 'super_admin' &&
    (role === 'super_admin' || role === 'system_admin')
  ) {
    return jsonResponse({ error: 'Only a Super Admin can assign or edit administrator roles.' }, 403);
  }

  const { data: target, error: targetError } = await service
    .from('admin_memberships')
    .select('role, active')
    .eq('user_id', userId)
    .maybeSingle();
  if (targetError) return jsonResponse({ error: targetError.message }, 500);
  if (!target) return jsonResponse({ error: 'Administrator membership was not found.' }, 404);
  if (actorRole !== 'super_admin' && (target.role === 'super_admin' || target.role === 'system_admin')) {
    return jsonResponse({ error: 'Only a Super Admin can edit a Super Admin or System Admin.' }, 403);
  }
  if (target.role === 'super_admin' && (role !== 'super_admin' || !active)) {
    const { count, error: countError } = await service
      .from('admin_memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('role', 'super_admin')
      .eq('active', true);
    if (countError) return jsonResponse({ error: countError.message }, 500);
    if ((count ?? 0) <= 1) {
      return jsonResponse({ error: 'The last active Super Admin cannot be removed or deactivated.' }, 409);
    }
  }

  const { error: updateError } = await service
    .from('admin_memberships')
    .update({ role, active, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  if (updateError) return jsonResponse({ error: updateError.message }, 500);

  const { error: auditError } = await service.from('admin_audit_logs').insert({
    actor_id: actor.id,
    action: 'update',
    entity: 'admin_memberships',
    entity_id: userId,
    before_data: { role: target.role, active: target.active },
    after_data: { role, active },
  });
  if (auditError) {
    console.error('Administrator membership audit record failed:', auditError);
    return jsonResponse({ error: 'Membership changed, but the audit record could not be written.' }, 500);
  }
  return jsonResponse({ userId, role, active });
});
