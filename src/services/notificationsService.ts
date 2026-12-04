import { Platform } from 'react-native';

import type { AppNotification, NotificationType } from '@/types';
import { normalizeError } from '@/utils/errors';

import { getSupabaseClient } from './supabase';

function isNotificationType(value: string): value is NotificationType {
  return ['report_update', 'reward', 'security', 'system'].some((type) => type === value);
}

function mapNotification(row: {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  report_id: string | null;
  read_at: string | null;
  data: unknown;
  created_at: string;
}): AppNotification {
  if (!isNotificationType(row.type)) {
    throw new Error(`Unknown notification type returned by Supabase: ${row.type}`);
  }
  const data =
    row.data && typeof row.data === 'object' && !Array.isArray(row.data)
      ? Object.fromEntries(
          Object.entries(row.data).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          ),
        )
      : undefined;
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    body: row.body,
    type: row.type,
    reportId: row.report_id,
    read: Boolean(row.read_at),
    createdAt: row.created_at,
    data,
  };
}

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

export const notificationsService = {
  list(): Promise<AppNotification[]> {
    return apiCall(async () => {
      const { data, error } = await getSupabaseClient()
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        throw error;
      }
      return data.map(mapNotification);
    });
  },

  markRead(notificationId: string): Promise<void> {
    return apiCall(async () => {
      const { error } = await getSupabaseClient()
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId);
      if (error) {
        throw error;
      }
    });
  },

  markAllRead(): Promise<void> {
    return apiCall(async () => {
      const { error } = await getSupabaseClient()
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .is('read_at', null);
      if (error) {
        throw error;
      }
    });
  },

  registerPushToken(token: string): Promise<void> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const { data, error: authError } = await client.auth.getUser();
      if (authError) {
        throw authError;
      }
      if (!data.user) {
        throw new Error('You must be signed in to register push notifications.');
      }
      const platform =
        Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web'
          ? Platform.OS
          : 'unknown';
      const { error } = await client.from('push_tokens').upsert(
        {
          user_id: data.user.id,
          token,
          platform,
        },
        { onConflict: 'user_id,token' },
      );
      if (error) {
        throw error;
      }
    });
  },
};
