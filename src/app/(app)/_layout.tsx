import { Redirect, Stack, useSegments } from 'expo-router';

import { LoadingScreen } from '@/components/LoadingScreen';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/constants/theme';

export default function AppLayout() {
  const { initializing, isAuthenticated, needsProfile } = useAuth();
  const segments = useSegments();

  if (initializing) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/login" />;
  }

  if (needsProfile && !segments.includes('profile-setup')) {
    return <Redirect href="/profile-setup" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="profile-setup" options={{ gestureEnabled: false }} />
      <Stack.Screen name="report/success" options={{ gestureEnabled: false }} />
      <Stack.Screen name="report/[id]" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="demo/police-console" />
    </Stack>
  );
}
