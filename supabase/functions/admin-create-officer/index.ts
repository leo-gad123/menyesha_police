import {
  authorizeAdmin,
  corsHeadersForRequest,
  getAdminDashboardRedirectUrl,
  isJsonRequest,
  jsonResponse,
} from '../_shared/admin.ts';

Deno.serve(async (request) => {
  const respond = (body: unknown, status = 200) => jsonResponse(body, status, request);
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersForRequest(request) });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return respond({ error: 'A JSON POST request is required.' }, 405);
  }
  const authorization = await authorizeAdmin(request, 'officers.manage');
  if ('response' in authorization) return authorization.response;
  const { actor, service } = authorization.admin;

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return respond({ error: 'Request body must be valid JSON.' }, 400);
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
    return respond({ error: 'Name, valid email, badge number, rank, and station are required.' }, 400);
  }

  const { data: station, error: stationError } = await service
    .from('stations')
    .select('id')
    .eq('id', stationId)
    .eq('active', true)
    .maybeSingle();
  if (stationError) return respond({ error: stationError.message }, 500);
  if (!station) return respond({ error: 'Choose an active police station.' }, 400);

  // Check the local tables first so the administrator gets a precise message
  // instead of an opaque Auth or unique-constraint failure.
  const { count: emailProfileCount, error: emailProfileError } = await service
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('email', email);
  if (emailProfileError) return respond({ error: emailProfileError.message }, 500);
  if ((emailProfileCount ?? 0) > 0) {
    return respond({ error: `An account with the email ${email} already exists.` }, 409);
  }

  const { count: emailOfficerCount, error: emailOfficerError } = await service
    .from('officers')
    .select('id', { count: 'exact', head: true })
    .eq('email', email);
  if (emailOfficerError) return respond({ error: emailOfficerError.message }, 500);
  if ((emailOfficerCount ?? 0) > 0) {
    return respond({ error: `An officer account with the email ${email} already exists.` }, 409);
  }

  const { count: badgeCount, error: badgeError } = await service
    .from('officers')
    .select('id', { count: 'exact', head: true })
    .eq('badge_number', badgeNumber);
  if (badgeError) return respond({ error: badgeError.message }, 500);
  if ((badgeCount ?? 0) > 0) {
    return respond({ error: `Badge number ${badgeNumber} is already assigned to another officer.` }, 409);
  }

  if (phone) {
    const { count: phoneCount, error: phoneError } = await service
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('phone', phone);
    if (phoneError) return respond({ error: phoneError.message }, 500);
    if ((phoneCount ?? 0) > 0) {
      return respond({ error: `The phone number ${phone} is already linked to another account.` }, 409);
    }
  }

  const { data: invited, error: inviteError } = await service.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, phone, account_type: 'police_officer' },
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
    return respond({ error: message || 'The invitation email could not be sent.' }, 400);
  }
  if (!invited.user) return respond({ error: 'Officer invitation did not return a user record.' }, 502);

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
    return respond({ error: officerError.message }, 400);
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
    return respond({ error: 'Officer invited, but the audit record could not be written.' }, 500);
  }
  return respond({ officer }, 201);
});
