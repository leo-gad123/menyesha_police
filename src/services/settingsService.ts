import type { AppSettings } from '@/types';

import { getJson, setJson, storageKeys } from './storage';

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  notifications: {
    reportUpdates: true,
    rewardUpdates: true,
    securityAlerts: true,
    pushEnabled: true,
  },
  privacy: {
    shareStatistics: false,
    showPreciseLocationToOfficers: true,
    allowProfileDiscovery: false,
  },
  onboardingComplete: false,
};

export async function loadSettings(): Promise<AppSettings> {
  const stored = await getJson<Partial<AppSettings>>(storageKeys.settings);
  if (!stored) {
    return DEFAULT_SETTINGS;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...stored.notifications,
    },
    privacy: {
      ...DEFAULT_SETTINGS.privacy,
      ...stored.privacy,
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await setJson(storageKeys.settings, settings);
}
