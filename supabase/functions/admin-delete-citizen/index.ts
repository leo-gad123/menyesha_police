import { authorizeAdmin, corsHeadersForRequest, isJsonRequest, jsonResponse } from '../_shared/admin.ts';

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REPORT_BATCH_SIZE = 500;
const STORAGE_BATCH_SIZE = 100;

Deno.serve(async (request) => {
  const respond = (body: unknown, status = 200) => jsonResponse(body, status, request);
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersForRequest(request) });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return respond({ error: 'A JSON POST request is required.' }, 405);
  }

  const authorization = await authorizeAdmin(request, 'citizens.manage');
  if ('response' in authorization) return authorization.response;
  const { actor, service } = authorization.admin;

  let payload: { userId?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond({ error: 'Request body must be valid JSON.' }, 400);
  }
  const userId = typeof payload.userId === 'string' ? payload.userId : '';
  if (!ID_PATTERN.test(userId)) {
    return respond({ error: 'A valid citizen account id is required.' }, 400);
  }
  if (userId === actor.id) {
    return respond({ error: 'You cannot delete your own account.' }, 400);
  }

  const { data: citizen, error: citizenError } = await service
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();
  if (citizenError) return respond({ error: citizenError.message }, 500);
  if (!citizen) return respond({ error: 'Citizen account was not found.' }, 404);

  const [{ data: membership, error: membershipError }, { data: officer, error: officerError }] =
    await Promise.all([
      service.from('admin_memberships').select('user_id').eq('user_id', userId).maybeSingle(),
      service.from('officers').select('id').eq('auth_user_id', userId).maybeSingle(),
    ]);
  if (membershipError) return respond({ error: membershipError.message }, 500);
  if (officerError) return respond({ error: officerError.message }, 500);
  if (membership || officer) {
    return respond({ error: 'Only citizen accounts can be deleted from this page.' }, 403);
  }

  const reportIds: string[] = [];
  for (let offset = 0; ; offset += REPORT_BATCH_SIZE) {
    const { data, error } = await service
      .from('reports')
      .select('id')
      .eq('citizen_id', userId)
      .range(offset, offset + REPORT_BATCH_SIZE - 1);
    if (error) return respond({ error: error.message }, 500);
    reportIds.push(...data.map((report) => report.id));
    if (data.length < REPORT_BATCH_SIZE) break;
  }

  const storagePaths: string[] = [];
  for (let offset = 0; offset < reportIds.length; offset += REPORT_BATCH_SIZE) {
    const reportBatch = reportIds.slice(offset, offset + REPORT_BATCH_SIZE);
    const { data, error } = await service
      .from('report_photos')
      .select('storage_path')
      .in('report_id', reportBatch);
    if (error) return respond({ error: error.message }, 500);
    storagePaths.push(...data.map((photo) => photo.storage_path));
  }

  for (let offset = 0; offset < storagePaths.length; offset += STORAGE_BATCH_SIZE) {
    const { error } = await service.storage
      .from('report-evidence')
      .remove(storagePaths.slice(offset, offset + STORAGE_BATCH_SIZE));
    if (error) return respond({ error: `Evidence cleanup failed: ${error.message}` }, 500);
  }

  const { error: payoutError } = await service
    .from('payout_requests')
    .delete()
    .eq('user_id', userId);
  if (payoutError) return respond({ error: payoutError.message }, 500);

  const { error: deleteError } = await service.auth.admin.deleteUser(userId);
  if (deleteError) return respond({ error: deleteError.message }, 500);

  const { error: auditError } = await service.from('admin_audit_logs').insert({
    actor_id: actor.id,
    action: 'delete',
    entity: 'citizen',
    entity_id: userId,
    after_data: { deleted: true, reports_deleted: reportIds.length },
  });
  if (auditError) {
    console.error('Citizen deletion audit record failed:', auditError);
    return respond({ error: 'Citizen account was deleted, but its audit record could not be written.' }, 500);
  }

  return respond({ userId, deleted: true, reportsDeleted: reportIds.length });
});
