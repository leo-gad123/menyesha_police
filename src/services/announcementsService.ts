import { IS_MOCK_MODE } from '@/constants/config';
import type { Announcement } from '@/types';
import { normalizeError } from '@/utils/errors';

import { http, unwrap } from './http';
import { mockGetAnnouncements } from './mock/mockBackend';

export async function getAnnouncements(): Promise<Announcement[]> {
  try {
    return IS_MOCK_MODE
      ? await mockGetAnnouncements()
      : await unwrap<Announcement[]>(http.get('/announcements'));
  } catch (error) {
    throw normalizeError(error);
  }
}
