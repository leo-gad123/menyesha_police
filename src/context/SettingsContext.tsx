import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { translate, type TranslationKey } from '@/constants/i18n';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/services/settingsService';
import { getErrorMessage } from '@/utils/errors';
import { useToast } from '@/context/ToastContext';
import type { AppSettings, Language } from '@/types';

type NotificationPreference = keyof AppSettings['notifications'];
type PrivacyPreference = keyof AppSettings['privacy'];

interface SettingsContextValue {
  settings: AppSettings;
  hydrated: boolean;
  language: Language;
  t: (key: TranslationKey, variables?: Record<string, string | number>) => string;
  setLanguage: (language: Language) => Promise<void>;
  setNotificationPreference: (key: NotificationPreference, value: boolean) => Promise<void>;
  setPrivacyPreference: (key: PrivacyPreference, value: boolean) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    loadSettings().then((stored) => {
      if (active) {
        setSettings(stored);
        setHydrated(true);
      }
    }).catch((error: unknown) => {
      if (active) {
        setHydrated(true);
        showToast(getErrorMessage(error, 'Unable to load saved settings.'), 'error');
      }
    });
    return () => {
      active = false;
    };
  }, [showToast]);

  const commit = useCallback(async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  }, []);

  const setLanguage = useCallback(
    async (language: Language) => {
      await commit({ ...settings, language });
    },
    [commit, settings],
  );

  const setNotificationPreference = useCallback(
    async (key: NotificationPreference, value: boolean) => {
      await commit({
        ...settings,
        notifications: { ...settings.notifications, [key]: value },
      });
    },
    [commit, settings],
  );

  const setPrivacyPreference = useCallback(
    async (key: PrivacyPreference, value: boolean) => {
      await commit({
        ...settings,
        privacy: { ...settings.privacy, [key]: value },
      });
    },
    [commit, settings],
  );

  const completeOnboarding = useCallback(async () => {
    await commit({ ...settings, onboardingComplete: true });
  }, [commit, settings]);

  const resetOnboarding = useCallback(async () => {
    await commit({ ...settings, onboardingComplete: false });
  }, [commit, settings]);

  const t = useCallback(
    (key: TranslationKey, variables?: Record<string, string | number>) =>
      translate(settings.language, key, variables),
    [settings.language],
  );

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      hydrated,
      language: settings.language,
      t,
      setLanguage,
      setNotificationPreference,
      setPrivacyPreference,
      completeOnboarding,
      resetOnboarding,
    }),
    [
      settings,
      hydrated,
      t,
      setLanguage,
      setNotificationPreference,
      setPrivacyPreference,
      completeOnboarding,
      resetOnboarding,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used inside SettingsProvider.');
  }
  return context;
}
