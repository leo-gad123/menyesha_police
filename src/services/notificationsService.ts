import { IS_MOCK_MODE } from '@/constants/config';
import type { AppNotification } from '@/types';
import { normalizeError } from '@/utils/errors';

import { http, unwrap } from './http';
import {
  mockGetNotifications,
  mockMarkAllNotificationsRead,
  mockMarkNotificationRead,
  mockRegisterPushToken,
} from './mock/mockBackend';

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

export const notificationsService = {
  list(): Promise<AppNotification[]> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockGetNotifications()
        : unwrap<AppNotification[]>(http.get('/notifications')),
    );
  },

  markRead(notificationId: string): Promise<void> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockMarkNotificationRead(notificationId)
        : unwrap<void>(http.patch(`/notifications/${notificationId}/read`)),
    );
  },

  markAllRead(): Promise<void> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockMarkAllNotificationsRead()
        : unwrap<void>(http.post('/notifications/read-all')),
    );
  },

  registerPushToken(token: string): Promise<void> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockRegisterPushToken(token)
        : unwrap<void>(http.post('/notifications/push-token', { token })),
    );
  },
};
