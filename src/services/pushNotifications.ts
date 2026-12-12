import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { notificationsService } from './notificationsService';

export const PUSH_CHANNEL_ID = 'menyesha-updates';

let currentDeviceToken: string | null = null;

if (Platform.OS !== 'web') {
  // Announcements must behave like a real phone notification, including while
  // the app is open, so let the OS show the banner/list and play the sound.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function configuredProjectId(): string | undefined {
  const fromConfig = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof fromConfig === 'string' && fromConfig.trim()) {
    return fromConfig.trim();
  }
  const fromEasConfig = Constants.easConfig?.projectId;
  if (typeof fromEasConfig === 'string' && fromEasConfig.trim()) {
    return fromEasConfig.trim();
  }
  const fromEnv = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim();
  return fromEnv || undefined;
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
    name: 'Security announcements',
    description: 'Alerts published by police administrators.',
    // eslint-disable-next-line import/namespace -- the enum is re-exported through a .d.ts chain the lint rule cannot follow
    importance: Notifications.AndroidImportance.MAX,
    lightColor: '#20396D',
    sound: 'default',
    vibrationPattern: [0, 250, 200, 250],
    enableVibrate: true,
  });
}

/**
 * Requests notification permission (once) and stores this device's Expo push
 * token against the signed-in account. Returns null on web, simulators, when
 * permission is denied, or when the EAS project ID is missing.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) {
    return null;
  }

  await ensureAndroidChannel();

  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }
  if (!granted) {
    return null;
  }

  const projectId = configuredProjectId();
  if (!projectId) {
    console.warn(
      'Push notifications are not configured: set extra.eas.projectId in app.json or EXPO_PUBLIC_EAS_PROJECT_ID.',
    );
    return null;
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  await notificationsService.registerPushToken(token.data);
  currentDeviceToken = token.data;
  return token.data;
}

export async function unregisterPushTokenAsync(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  if (currentDeviceToken === token) {
    currentDeviceToken = null;
  }
  await notificationsService.unregisterPushToken(token);
}

/** Removes this device from the signed-in account before it signs out. */
export async function unregisterCurrentDeviceTokenAsync(): Promise<void> {
  if (!currentDeviceToken) {
    return;
  }
  await unregisterPushTokenAsync(currentDeviceToken);
}
