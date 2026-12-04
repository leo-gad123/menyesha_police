import { authorizeAdmin, corsHeaders, isJsonRequest, jsonResponse } from '../_shared/admin.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return jsonResponse({ error: 'A JSON POST request is required.' }, 405);
  }
  const authorization = await authorizeAdmin(request, 'officers.manage');
  if ('response' in authorization) return authorization.response;
  const { actor, service } = authorization.admin;

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400);
  }
  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const phone = typeof payload.phone === 'string' ? payload.phone.trim() : null;
  const badgeNumber = typeof payload.badgeNumber === 'string' ? payload.badgeNumber.trim() : '';
  const rank = typeof payload.rank === 'string' ? payload.rank.trim() : '';
  const stationId = typeof payload.stationId === 'string' ? payload.stationId : null;
  if (
    fullName.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    badgeNumber.length < 2 ||
    rank.length < 2 ||
    !stationId
  ) {
    return jsonResponse({ error: 'Name, valid email, badge number, rank, and station are required.' }, 400);
  }

  const { data: station, error: stationError } = await service
    .from('stations')
    .select('id')
    .eq('id', stationId)
    .eq('active', true)
    .maybeSingle();
  if (stationError) return jsonResponse({ error: stationError.message }, 500);
  if (!station) return jsonResponse({ error: 'Choose an active police station.' }, 400);

  const { data: invited, error: inviteError } = await service.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, phone, account_type: 'police_officer' },
  });
  if (inviteError) return jsonResponse({ error: inviteError.message }, 400);
  if (!invited.user) return jsonResponse({ error: 'Officer invitation did not return a user record.' }, 502);

  const { data: officer, error: officerError } = await service
    .from('officers')
    .insert({
      auth_user_id: invited.user.id,
      full_name: fullName,
      email,
      phone,
      badge_number: badgeNumber,
      rank,
      station_id: stationId,
    })
    .select('id, full_name, email, badge_number, station_id')
    .single();
  if (officerError) {
    const { error: cleanupError } = await service.auth.admin.deleteUser(invited.user.id);
    if (cleanupError) console.error('Could not remove the invited officer after registration failed:', cleanupError);
    return jsonResponse({ error: officerError.message }, 400);
  }

  const { error: auditError } = await service.from('admin_audit_logs').insert({
    actor_id: actor.id,
    action: 'invite',
    entity: 'officers',
    entity_id: officer.id,
    after_data: { full_name: fullName, email, badge_number: badgeNumber, station_id: stationId },
  });
  if (auditError) {
    console.error('Officer invitation audit record failed:', auditError);
    return jsonResponse({ error: 'Officer invited, but the audit record could not be written.' }, 500);
  }
  return jsonResponse({ officer }, 201);
});
