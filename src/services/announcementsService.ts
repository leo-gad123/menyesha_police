import type { Announcement } from '@/types';
import { normalizeError } from '@/utils/errors';

import { getSupabaseClient } from './supabase';

export async function getAnnouncements(): Promise<Announcement[]> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('announcements')
      .select('*')
      .eq('published', true)
      .order('pinned', { ascending: false })
      .order('published_at', { ascending: false });
    if (error) {
      throw error;
    }

    return data.map((item) => {
      if (
        !['security', 'community', 'advisory'].includes(item.category) ||
        !['info', 'warning', 'critical'].includes(item.priority)
      ) {
        throw new Error('Supabase returned an announcement with unsupported category or priority.');
      }
      return {
        id: item.id,
        title: item.title,
        body: item.body,
        category: item.category as Announcement['category'],
        priority: item.priority as Announcement['priority'],
        publishedAt: item.published_at,
        pinned: item.pinned,
      };
    });
  } catch (error) {
    throw normalizeError(error);
  }
}
