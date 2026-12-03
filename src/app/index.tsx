import { Redirect } from 'expo-router';

import { LoadingScreen } from '@/components/LoadingScreen';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';

export default function IndexScreen() {
  const { initializing, isAuthenticated, needsProfile } = useAuth();
  const { hydrated, settings } = useSettings();

  if (initializing || !hydrated) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return (
      <Redirect href={settings.onboardingComplete ? '/login' : '/onboarding'} />
    );
  }

  if (needsProfile) {
    return <Redirect href="/profile-setup" />;
  }

  return <Redirect href="/home" />;
}
