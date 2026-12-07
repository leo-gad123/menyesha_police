import { authorizeAdmin, corsHeadersForRequest, isJsonRequest, jsonResponse } from '../_shared/admin.ts';

type Provider = 'mtn' | 'airtel';
type Action = 'initiate' | 'check';

interface Payout {
  id: string;
  transaction_id: string;
  user_id: string;
  amount_rwf: number;
  status: string;
  last_checked_at: string | null;
  payout_method: Provider | null;
  recipient_phone: string | null;
  payment_provider: Provider | null;
  provider_reference: string | null;
}

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SANDBOX_MODE = 'sandbox';
const MTN_BASE_URL = 'https://sandbox.momodeveloper.mtn.com';
const AIRTEL_BASE_URL = 'https://openapiuat.airtel.africa';

function getProviderConfig(provider: Provider) {
  if ((Deno.env.get('PAYOUT_MODE') ?? SANDBOX_MODE).toLowerCase() !== SANDBOX_MODE) {
    throw new Error('Payout processing is locked to sandbox mode. Live transfers are not enabled.');
  }
  if (provider === 'mtn') {
    const subscriptionKey = Deno.env.get('MTN_MOMO_DISBURSEMENT_SUBSCRIPTION_KEY');
    const apiUser = Deno.env.get('MTN_MOMO_API_USER');
    const apiKey = Deno.env.get('MTN_MOMO_API_KEY');
    if (!subscriptionKey || !apiUser || !apiKey) {
      throw new Error('MTN MoMo sandbox credentials are not configured in Supabase Edge Function secrets.');
    }
    return { provider, subscriptionKey, apiUser, apiKey };
  }
  const clientId = Deno.env.get('AIRTEL_CLIENT_ID');
  const clientSecret = Deno.env.get('AIRTEL_CLIENT_SECRET');
  if (!clientId || !clientSecret) {
    throw new Error('Airtel Money sandbox credentials are not configured in Supabase Edge Function secrets.');
  }
  return { provider, clientId, clientSecret };
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error('Provider returned an invalid response body.');
    }
    return value as Record<string, unknown>;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Provider returned a non-JSON response.');
    }
    throw error;
  }
}

async function getMtnToken(config: ReturnType<typeof getProviderConfig>): Promise<string> {
  if (config.provider !== 'mtn') throw new Error('MTN configuration is required.');
  const response = await fetch(`${MTN_BASE_URL}/disbursement/token/`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${config.apiUser}:${config.apiKey}`)}`,
      'Ocp-Apim-Subscription-Key': config.subscriptionKey,
    },
    signal: AbortSignal.timeout(15000),
  });
  const payload = await readJson(response);
  if (!response.ok || typeof payload.access_token !== 'string') {
    throw new Error(`MTN MoMo sandbox authentication failed (HTTP ${response.status}).`);
  }
  return payload.access_token;
}

async function getAirtelToken(config: ReturnType<typeof getProviderConfig>): Promise<string> {
  if (config.provider !== 'airtel') throw new Error('Airtel configuration is required.');
  const response = await fetch(`${AIRTEL_BASE_URL}/auth/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: '*/*' },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(15000),
  });
  const payload = await readJson(response);
  if (!response.ok || typeof payload.access_token !== 'string') {
    throw new Error(`Airtel Money sandbox authentication failed (HTTP ${response.status}).`);
  }
  return payload.access_token;
}

function normalizedPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    throw new Error('The saved payout phone number is invalid.');
  }
  return digits;
}

async function startMtnTransfer(
  config: ReturnType<typeof getProviderConfig>,
  token: string,
  payout: Payout,
  reference: string,
): Promise<string> {
  if (config.provider !== 'mtn' || !payout.recipient_phone) throw new Error('MTN payout details are incomplete.');
  const response = await fetch(`${MTN_BASE_URL}/disbursement/v1_0/transfer`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': config.subscriptionKey,
      'X-Reference-Id': reference,
      'X-Target-Environment': 'sandbox',
    },
    body: JSON.stringify({
      amount: String(Math.round(Number(payout.amount_rwf))),
      currency: 'RWF',
      externalId: payout.id,
      payee: { partyIdType: 'MSISDN', partyId: normalizedPhone(payout.recipient_phone) },
      payerMessage: 'MENYESHA verified report reward',
      payeeNote: 'MENYESHA verified report reward',
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok && response.status !== 202) {
    throw new Error(`MTN MoMo sandbox did not accept the transfer (HTTP ${response.status}).`);
  }
  return `HTTP_${response.status}`;
}

async function startAirtelTransfer(
  config: ReturnType<typeof getProviderConfig>,
  token: string,
  payout: Payout,
  reference: string,
): Promise<string> {
  if (config.provider !== 'airtel' || !payout.recipient_phone) throw new Error('Airtel payout details are incomplete.');
  const response = await fetch(`${AIRTEL_BASE_URL}/standard/v1/disbursements`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Country': 'RW',
      'X-Currency': 'RWF',
    },
    body: JSON.stringify({
      reference: payout.id,
      subscriber: {
        country: 'RW',
        currency: 'RWF',
        msisdn: normalizedPhone(payout.recipient_phone),
      },
      transaction: {
        amount: String(Math.round(Number(payout.amount_rwf))),
        id: reference,
      },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const payload = await readJson(response);
  if (!response.ok) {
    throw new Error(`Airtel Money sandbox did not accept the transfer (HTTP ${response.status}).`);
  }
  const status = getAirtelStatus(payload);
  return status ?? `HTTP_${response.status}`;
}

function getAirtelStatus(payload: Record<string, unknown>): string | null {
  const data = payload.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const transaction = Reflect.get(data, 'transaction');
  if (!transaction || typeof transaction !== 'object' || Array.isArray(transaction)) return null;
  const status = Reflect.get(transaction, 'status');
  return typeof status === 'string' ? status.toUpperCase() : null;
}

async function checkMtnTransfer(
  config: ReturnType<typeof getProviderConfig>,
  token: string,
  reference: string,
): Promise<string> {
  if (config.provider !== 'mtn') throw new Error('MTN configuration is required.');
  const response = await fetch(
    `${MTN_BASE_URL}/disbursement/v1_0/transfer/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Ocp-Apim-Subscription-Key': config.subscriptionKey,
        'X-Target-Environment': 'sandbox',
      },
      signal: AbortSignal.timeout(15000),
    },
  );
  const payload = await readJson(response);
  if (!response.ok) throw new Error(`MTN MoMo status check failed (HTTP ${response.status}).`);
  const status = payload.status;
  if (typeof status !== 'string') throw new Error('MTN MoMo returned no transfer status.');
  return status.toUpperCase();
}

async function checkAirtelTransfer(
  config: ReturnType<typeof getProviderConfig>,
  token: string,
  reference: string,
): Promise<string> {
  if (config.provider !== 'airtel') throw new Error('Airtel configuration is required.');
  const response = await fetch(
    `${AIRTEL_BASE_URL}/standard/v1/disbursements/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'X-Country': 'RW',
        'X-Currency': 'RWF',
      },
      signal: AbortSignal.timeout(15000),
    },
  );
  const payload = await readJson(response);
  if (!response.ok) throw new Error(`Airtel Money status check failed (HTTP ${response.status}).`);
  const status = getAirtelStatus(payload);
  if (!status) throw new Error('Airtel Money returned no transaction status.');
  return status;
}

function isProviderSuccess(provider: Provider, status: string): boolean {
  return provider === 'mtn'
    ? status === 'SUCCESSFUL'
    : status === 'TS' || status === 'SUCCESSFUL';
}

function isProviderFailure(provider: Provider, status: string): boolean {
  return provider === 'mtn'
    ? status === 'FAILED'
    : status === 'TF' || status === 'FAILED';
}

Deno.serve(async (request) => {
  const respond = (body: unknown, status = 200) =>
    jsonResponse(body, status, request);
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersForRequest(request) });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return respond({ error: 'A JSON POST request is required.' }, 405);
  }

  const authorization = await authorizeAdmin(request, 'finance.manage');
  if ('response' in authorization) return authorization.response;
  const { service, actor } = authorization.admin;

  let payload: { payoutId?: unknown; action?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond({ error: 'Request body must be valid JSON.' }, 400);
  }
  const payoutId = typeof payload.payoutId === 'string' ? payload.payoutId : '';
  const action = payload.action;
  if (!ID_PATTERN.test(payoutId) || (action !== 'initiate' && action !== 'check')) {
    return respond({ error: 'A valid payout id and action are required.' }, 400);
  }

  const { data: payout, error: payoutError } = await service
    .from('payout_requests')
    .select('*')
    .eq('id', payoutId)
    .maybeSingle();
  if (payoutError) return respond({ error: 'Unable to load the payout request.' }, 500);
  if (!payout) return respond({ error: 'Payout request was not found.' }, 404);

  const payoutRow = payout as Payout;
  const provider = action === 'check' ? payoutRow.payment_provider : payoutRow.payout_method;
  if (provider !== 'mtn' && provider !== 'airtel') {
    return respond({ error: 'The payout has no valid MTN or Airtel payment method.' }, 400);
  }
  if (!payoutRow.recipient_phone || !Number.isFinite(Number(payoutRow.amount_rwf)) || Number(payoutRow.amount_rwf) <= 0) {
    return respond({ error: 'The payout recipient or amount is invalid.' }, 400);
  }

  let config: ReturnType<typeof getProviderConfig>;
  try {
    config = getProviderConfig(provider);
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : 'Payout provider is not configured.' }, 503);
  }

  try {
    const token = provider === 'mtn' ? await getMtnToken(config) : await getAirtelToken(config);
    if (action === 'initiate') {
      if (payoutRow.status !== 'awaiting_payment' && payoutRow.status !== 'approved') {
        return respond({ error: 'Only finance-approved payouts awaiting payment can be initiated.' }, 409);
      }

      const reference = payoutRow.id;
      const { data: claimed, error: claimError } = await service
        .from('payout_requests')
        .update({
          status: 'processing',
          payment_provider: provider,
          provider_reference: reference,
          provider_status: 'SUBMITTING',
          last_checked_at: new Date().toISOString(),
        })
        .eq('id', payoutRow.id)
        .in('status', ['awaiting_payment', 'approved'])
        .select('id')
        .maybeSingle();
      if (claimError) return respond({ error: 'Unable to reserve the payout for processing.' }, 500);
      if (!claimed) return respond({ error: 'This payout is already being processed or has changed state.' }, 409);

      const providerStatus = provider === 'mtn'
        ? await startMtnTransfer(config, token, payoutRow, reference)
        : await startAirtelTransfer(config, token, payoutRow, reference);
      const { error: updateError } = await service
        .from('payout_requests')
        .update({ provider_status: providerStatus, last_checked_at: new Date().toISOString() })
        .eq('id', payoutRow.id)
        .eq('status', 'processing');
      if (updateError) {
        console.error('Provider accepted a payout but its response could not be saved:', payoutRow.id, updateError);
        return respond({ error: 'The provider accepted the request, but the result could not be saved. Check provider status before taking further action.' }, 500);
      }
      const { error: auditError } = await service.from('admin_audit_logs').insert({
        actor_id: actor.id,
        action: 'payout_transfer_initiated',
        entity: 'payout_requests',
        entity_id: payoutRow.id,
        before_data: { status: payoutRow.status },
        after_data: {
          status: 'processing',
          provider,
          providerStatus,
          amountRwf: payoutRow.amount_rwf,
        },
      });
      if (auditError) {
        console.error('Provider accepted a payout but its audit record could not be saved:', payoutRow.id, auditError);
        return respond({ error: 'The provider accepted the request, but its audit record could not be saved. Check provider status before taking further action.' }, 500);
      }
      return respond({ payoutId: payoutRow.id, status: 'processing', providerStatus });
    }

    if (payoutRow.status !== 'processing' || !payoutRow.payment_provider || !payoutRow.provider_reference) {
      return respond({ error: 'Only a processing payout with a provider reference can be checked.' }, 409);
    }
    if (payoutRow.payment_provider !== provider) {
      return respond({ error: 'The payout provider does not match the saved transfer.' }, 409);
    }
    if (
      payoutRow.last_checked_at
      && Date.now() - Date.parse(payoutRow.last_checked_at) < 30000
    ) {
      return respond({ error: 'A provider status check is already recent. Wait 30 seconds before checking again.' }, 409);
    }

    const checkStartedAt = new Date().toISOString();
    let claimQuery = service
      .from('payout_requests')
      .update({ last_checked_at: checkStartedAt })
      .eq('id', payoutRow.id)
      .eq('status', 'processing');
    claimQuery = payoutRow.last_checked_at
      ? claimQuery.eq('last_checked_at', payoutRow.last_checked_at)
      : claimQuery.is('last_checked_at', null);
    const { data: checkClaim, error: checkClaimError } = await claimQuery
      .select('id')
      .maybeSingle();
    if (checkClaimError) return respond({ error: 'Unable to reserve the payout status check.' }, 500);
    if (!checkClaim) return respond({ error: 'Another status check has already started for this payout.' }, 409);

    const providerStatus = provider === 'mtn'
      ? await checkMtnTransfer(config, token, payoutRow.provider_reference)
      : await checkAirtelTransfer(config, token, payoutRow.provider_reference);
    const isPaid = isProviderSuccess(provider, providerStatus);
    const isFailed = isProviderFailure(provider, providerStatus);
    const now = new Date().toISOString();
    if (isPaid || isFailed) {
      const { error: finalizeError } = await service.rpc('finance_finalize_payout', {
        p_payout_id: payoutRow.id,
        p_status: isPaid ? 'paid' : 'failed',
        p_provider_status: providerStatus,
      });
      if (finalizeError) {
        console.error('Provider status was confirmed but payout finalization failed:', payoutRow.id, finalizeError);
        return respond({ error: 'Provider status was confirmed but could not be recorded. Check provider status before taking further action.' }, 500);
      }
    } else {
      const { error: statusError } = await service
        .from('payout_requests')
        .update({ provider_status: providerStatus, last_checked_at: now })
        .eq('id', payoutRow.id)
        .eq('status', 'processing');
      if (statusError) return respond({ error: 'Provider status was received but could not be saved.' }, 500);
    }

    console.info('Finance payout status checked:', {
      payoutId: payoutRow.id,
      actorId: actor.id,
      provider,
      providerStatus,
      result: isPaid ? 'paid' : isFailed ? 'failed' : 'processing',
    });
    return respond({
      payoutId: payoutRow.id,
      status: isPaid ? 'paid' : isFailed ? 'failed' : 'processing',
      providerStatus,
    });
  } catch (error) {
    console.error('Finance payout operation failed:', payoutRow.id, error);
    return respond({
      error: error instanceof Error
        ? error.message
        : 'Payment provider could not be reached. The payout remains in processing until its status is checked.',
    }, 502);
  }
});
