import AsyncStorage from '@react-native-async-storage/async-storage';

export const storageKeys = {
  authUser: 'menyesha.auth.user.v1',
  settings: 'menyesha.settings.v1',
  draftReport: 'menyesha.report.draft.v1',
  pendingReports: 'menyesha.report.queue.v1',
  mockDatabase: 'menyesha.mock.database.v1',
  notificationsSeen: 'menyesha.notifications.seen.v1',
  lastSync: 'menyesha.last.sync.v1',
} as const;

export async function getJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeKey(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}

export async function getString(key: string): Promise<string | null> {
  return AsyncStorage.getItem(key);
}

export async function setString(key: string, value: string): Promise<void> {
  await AsyncStorage.setItem(key, value);
}
