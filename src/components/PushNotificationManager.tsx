import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import {
  registerForPushNotificationsAsync,
  unregisterCurrentDeviceTokenAsync,
  unregisterPushTokenAsync,
} from '@/services/pushNotifications';

function announcementIdFrom(response: Notifications.NotificationResponse): string | null {
  const data: unknown = response.notification.request.content.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }
  const value = (data as Record<string, unknown>).announcementId;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Keeps the device push token in sync with the signed-in user and opens the
 * notifications list when an announcement notification is tapped.
 */
export function PushNotificationManager() {
  const { isAuthenticated } = useAuth();
  const { settings, hydrated } = useSettings();
  const tokenRef = useRef<string | null>(null);
  const registeringRef = useRef(false);
  const enabled = hydrated && isAuthenticated && settings.notifications.pushEnabled;

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    let active = true;

    const sync = async () => {
      if (!enabled) {
        tokenRef.current = null;
        try {
          await unregisterCurrentDeviceTokenAsync();
        } catch (error) {
          console.warn('Unable to unregister the push token:', error);
        }
        return;
      }

      if (registeringRef.current) {
        return;
      }
      registeringRef.current = true;
      try {
        const token = await registerForPushNotificationsAsync();
        if (!token) {
          return;
        }
        if (!active) {
          // The user disabled push (or signed out) while the token was being
          // obtained, so undo the registration that just completed.
          await unregisterPushTokenAsync(token);
          return;
        }
        tokenRef.current = token;
      } catch (error) {
        console.warn('Unable to register for push notifications:', error);
      } finally {
        registeringRef.current = false;
      }
    };

    void sync();

    return () => {
      active = false;
    };
  }, [enabled]);

  // Permission can be changed from the OS settings while the app is backgrounded.
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !enabled || registeringRef.current) {
        return;
      }
      registeringRef.current = true;
      void registerForPushNotificationsAsync()
        .then((token) => {
          if (token) {
            tokenRef.current = token;
          }
        })
        .catch((error: unknown) => {
          console.warn('Unable to refresh the push registration:', error);
        })
        .finally(() => {
          registeringRef.current = false;
        });
    });
    return () => subscription.remove();
  }, [enabled]);

  // Tapping an announcement notification opens the in-app notifications list.
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const open = (response: Notifications.NotificationResponse) => {
      if (announcementIdFrom(response)) {
        router.push('/notifications');
      }
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    const lastResponse = Notifications.getLastNotificationResponse();
    const timer = lastResponse ? setTimeout(() => open(lastResponse), 500) : null;
    if (lastResponse) {
      Notifications.clearLastNotificationResponse();
    }

    return () => {
      subscription.remove();
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, []);

  return null;
}
