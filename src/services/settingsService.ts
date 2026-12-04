import type { AppSettings } from '@/types';

import { getJson, setJson, storageKeys } from './storage';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeSettings(value: unknown): AppSettings {
  if (!isRecord(value)) {
    return DEFAULT_SETTINGS;
  }
  const notifications = isRecord(value.notifications) ? value.notifications : {};
  const privacy = isRecord(value.privacy) ? value.privacy : {};
  return {
    language: value.language === 'rw' || value.language === 'sw' ? value.language : 'en',
    notifications: {
      reportUpdates:
        typeof notifications.reportUpdates === 'boolean'
          ? notifications.reportUpdates
          : DEFAULT_SETTINGS.notifications.reportUpdates,
      rewardUpdates:
        typeof notifications.rewardUpdates === 'boolean'
          ? notifications.rewardUpdates
          : DEFAULT_SETTINGS.notifications.rewardUpdates,
      securityAlerts:
        typeof notifications.securityAlerts === 'boolean'
          ? notifications.securityAlerts
          : DEFAULT_SETTINGS.notifications.securityAlerts,
      pushEnabled:
        typeof notifications.pushEnabled === 'boolean'
          ? notifications.pushEnabled
          : DEFAULT_SETTINGS.notifications.pushEnabled,
    },
    privacy: {
      shareStatistics:
        typeof privacy.shareStatistics === 'boolean'
          ? privacy.shareStatistics
          : DEFAULT_SETTINGS.privacy.shareStatistics,
      showPreciseLocationToOfficers:
        typeof privacy.showPreciseLocationToOfficers === 'boolean'
          ? privacy.showPreciseLocationToOfficers
          : DEFAULT_SETTINGS.privacy.showPreciseLocationToOfficers,
      allowProfileDiscovery:
        typeof privacy.allowProfileDiscovery === 'boolean'
          ? privacy.allowProfileDiscovery
          : DEFAULT_SETTINGS.privacy.allowProfileDiscovery,
    },
    onboardingComplete:
      typeof value.onboardingComplete === 'boolean'
        ? value.onboardingComplete
        : DEFAULT_SETTINGS.onboardingComplete,
  };
}

export async function loadSettings(): Promise<AppSettings> {
  const stored = await getJson<Partial<AppSettings>>(storageKeys.settings);
  const localSettings = mergeSettings(stored);
  if (!isSupabaseConfigured()) {
    return localSettings;
  }

  const client = getSupabaseClient();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) {
    throw sessionError;
  }
  if (!sessionData.session) {
    return localSettings;
  }

  const { data, error } = await client
    .from('user_settings')
    .select('settings')
    .eq('user_id', sessionData.session.user.id)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('language')
    .eq('id', sessionData.session.user.id)
    .maybeSingle();
  if (profileError) {
    throw profileError;
  }
  const settings = data ? mergeSettings(data.settings) : localSettings;
  if (profile?.language === 'en' || profile?.language === 'rw' || profile?.language === 'sw') {
    settings.language = profile.language;
  }
  await setJson(storageKeys.settings, settings);
  return settings;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await setJson(storageKeys.settings, settings);
  if (!isSupabaseConfigured()) {
    return;
  }

  const client = getSupabaseClient();
  const { data, error: sessionError } = await client.auth.getSession();
  if (sessionError) {
    throw sessionError;
  }
  if (!data.session) {
    return;
  }

  const { error: profileError } = await client
    .from('profiles')
    .update({ language: settings.language })
    .eq('id', data.session.user.id);
  if (profileError) {
    throw profileError;
  }

  const { error } = await client.from('user_settings').upsert(
    {
      user_id: data.session.user.id,
      settings: {
        language: settings.language,
        notifications: { ...settings.notifications },
        privacy: { ...settings.privacy },
        onboardingComplete: settings.onboardingComplete,
      },
    },
    { onConflict: 'user_id' },
  );
  if (error) {
    throw error;
  }
}
