import { authorizeAdmin, corsHeaders, isJsonRequest, jsonResponse } from '../_shared/admin.ts';

type Entity = 'citizen' | 'officer';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return jsonResponse({ error: 'A JSON POST request is required.' }, 405);
  }

  let payload: { userId?: unknown; entity?: unknown; status?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400);
  }
  const entity = payload.entity as Entity;
  if (
    typeof payload.userId !== 'string' ||
    (entity !== 'citizen' && entity !== 'officer') ||
    (payload.status !== 'active' && payload.status !== 'suspended')
  ) {
    return jsonResponse({ error: 'A user id, entity, and valid account status are required.' }, 400);
  }

  const authorization = await authorizeAdmin(
    request,
    entity === 'citizen' ? 'citizens.manage' : 'officers.manage',
  );
  if ('response' in authorization) return authorization.response;
  const { actor, service } = authorization.admin;
  if (payload.userId === actor.id) {
    return jsonResponse({ error: 'You cannot suspend or restore your own account.' }, 400);
  }

  const { data: adminMembership, error: membershipError } = await service
    .from('admin_memberships')
    .select('user_id')
    .eq('user_id', payload.userId)
    .maybeSingle();
  if (membershipError) return jsonResponse({ error: membershipError.message }, 500);
  if (adminMembership) {
    return jsonResponse({ error: 'Administrator accounts must be managed through administrator settings.' }, 403);
  }

  if (entity === 'citizen') {
    const { data: officer, error: officerError } = await service
      .from('officers')
      .select('id')
      .eq('auth_user_id', payload.userId)
      .maybeSingle();
    if (officerError) return jsonResponse({ error: officerError.message }, 500);
    if (officer) {
      return jsonResponse({ error: 'Choose the officer account type to manage this account.' }, 400);
    }
  }

  const table = entity === 'citizen' ? 'profiles' : 'officers';
  const statusColumn = 'account_status';
  const { data: account, error: lookupError } = await service
    .from(table)
    .select(`id, ${statusColumn}`)
    .eq(entity === 'citizen' ? 'id' : 'auth_user_id', payload.userId)
    .maybeSingle();
  if (lookupError) return jsonResponse({ error: lookupError.message }, 500);
  if (!account) return jsonResponse({ error: 'Account was not found.' }, 404);

  const nextStatus = payload.status as 'active' | 'suspended';
  const priorStatus = Reflect.get(account, statusColumn) as 'active' | 'suspended';
  const { error: authError } = await service.auth.admin.updateUserById(payload.userId, {
    ban_duration: nextStatus === 'suspended' ? '876000h' : 'none',
  });
  if (authError) return jsonResponse({ error: authError.message }, 400);

  const { error: updateError } = await service
    .from(table)
    .update({ account_status: nextStatus })
    .eq(entity === 'citizen' ? 'id' : 'auth_user_id', payload.userId);
  if (updateError) {
    const { error: rollbackError } = await service.auth.admin.updateUserById(payload.userId, {
      ban_duration: priorStatus === 'suspended' ? '876000h' : 'none',
    });
    if (rollbackError) console.error('Unable to restore the prior Supabase Auth ban state:', rollbackError);
    return jsonResponse({ error: updateError.message }, 500);
  }

  const { error: auditError } = await service.from('admin_audit_logs').insert({
    actor_id: actor.id,
    action: nextStatus === 'suspended' ? 'suspend' : 'restore',
    entity,
    entity_id: payload.userId,
    before_data: { account_status: priorStatus },
    after_data: { account_status: nextStatus },
  });
  if (auditError) {
    console.error('Account-status audit record failed:', auditError);
    return jsonResponse({ error: 'Account status changed, but its audit record could not be written.' }, 500);
  }
  return jsonResponse({ userId: payload.userId, status: nextStatus });
});
