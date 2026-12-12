import {
  authorizeAdmin,
  corsHeadersForRequest,
  isJsonRequest,
  jsonResponse,
} from '../_shared/admin.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const ANDROID_CHANNEL_ID = 'menyesha-updates';
const BATCH_SIZE = 100;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface RecipientRow {
  user_id: string;
  title: string;
  body: string;
  token: string;
}

interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  priority: 'default' | 'high';
  channelId: string;
  data: { announcementId: string; type: 'security' };
}

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

/**
 * Sends the announcement that a police administrator just published to every
 * registered device in its audience. The per-recipient notification rows are
 * created by the `announcements_broadcast_published` database trigger, so the
 * push copy is already in each recipient's chosen language.
 */
Deno.serve(async (request) => {
  const respond = (body: unknown, status = 200) => jsonResponse(body, status, request);

  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeadersForRequest(request) });
  }
  if (request.method !== 'POST' || !isJsonRequest(request)) {
    return respond({ error: 'A JSON POST request is required.' }, 405);
  }

  const authorization = await authorizeAdmin(request, 'announcements.manage');
  if ('response' in authorization) {
    return authorization.response;
  }
  const { service } = authorization.admin;

  let payload: { announcementId?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond({ error: 'Request body must be valid JSON.' }, 400);
  }
  const announcementId =
    typeof payload.announcementId === 'string' ? payload.announcementId.trim() : '';
  if (!UUID_PATTERN.test(announcementId)) {
    return respond({ error: 'A valid announcementId is required.' }, 400);
  }

  const { data: announcement, error: announcementError } = await service
    .from('announcements')
    .select('id, published, priority')
    .eq('id', announcementId)
    .maybeSingle();
  if (announcementError) {
    console.error('Unable to load the announcement:', announcementError);
    return respond({ error: 'Unable to load the announcement.' }, 500);
  }
  if (!announcement) {
    return respond({ error: 'Announcement not found.' }, 404);
  }
  if (!announcement.published) {
    return respond(
      { error: 'Publish the announcement before sending push notifications.' },
      409,
    );
  }

  const { data: recipientRows, error: recipientError } = await service.rpc(
    'announcement_push_recipients',
    { p_announcement_id: announcementId },
  );
  if (recipientError) {
    console.error('Unable to load the announcement audience:', recipientError);
    return respond({ error: 'Unable to load the announcement audience.' }, 500);
  }

  const recipients = (recipientRows ?? []) as RecipientRow[];
  if (!recipients.length) {
    return respond({ sent: 0, failed: 0, removed: 0 });
  }

  const seenTokens = new Set<string>();
  const messages: ExpoMessage[] = [];
  for (const row of recipients) {
    if (seenTokens.has(row.token)) {
      continue;
    }
    // Only Expo push tokens can be delivered through the Expo push service.
    if (!/^Expo(nent)?PushToken\[[^\]]+\]$/.test(row.token)) {
      continue;
    }
    seenTokens.add(row.token);
    messages.push({
      to: row.token,
      title: row.title,
      body: row.body,
      sound: 'default',
      priority: announcement.priority === 'critical' ? 'high' : 'default',
      channelId: ANDROID_CHANNEL_ID,
      data: { announcementId, type: 'security' },
    });
  }

  if (!messages.length) {
    return respond({ sent: 0, failed: 0, removed: 0 });
  }

  let sent = 0;
  let failed = 0;
  const unregisteredTokens = new Set<string>();

  for (let offset = 0; offset < messages.length; offset += BATCH_SIZE) {
    const batch = messages.slice(offset, offset + BATCH_SIZE);
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(batch),
      });
      if (!response.ok) {
        console.error('Expo push request failed:', response.status, await response.text());
        failed += batch.length;
        continue;
      }

      const result = (await response.json()) as { data?: ExpoTicket[] };
      const tickets = Array.isArray(result.data) ? result.data : [];
      tickets.forEach((ticket, index) => {
        if (ticket.status === 'ok') {
          sent += 1;
          return;
        }
        failed += 1;
        if (ticket.details?.error === 'DeviceNotRegistered') {
          const token = batch[index]?.to;
          if (token) {
            unregisteredTokens.add(token);
          }
        }
        console.error('Expo push ticket error:', ticket.message ?? ticket.details?.error);
      });
    } catch (error) {
      console.error('Expo push request threw:', error);
      failed += batch.length;
    }
  }

  let removed = 0;
  if (unregisteredTokens.size) {
    const { error: removeError } = await service
      .from('push_tokens')
      .delete()
      .in('token', [...unregisteredTokens]);
    if (removeError) {
      console.error('Could not remove unregistered push tokens:', removeError);
    } else {
      removed = unregisteredTokens.size;
    }
  }

  return respond({ sent, failed, removed });
});
