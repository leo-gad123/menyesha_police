import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';

import { AppText } from './AppText';
import { AppLogo } from './AppLogo';

interface LoadingScreenProps {
  message?: string;
  minimal?: boolean;
}

export function LoadingScreen({ message = 'Loading MENYESHA SYSTEM…', minimal = false }: LoadingScreenProps) {
  if (minimal) {
    return (
      <View style={styles.minimal}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppLogo showTagline />
      <ActivityIndicator color={colors.primary} size="large" style={styles.spinner} />
      <AppText variant="small">{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xxxl,
    gap: spacing.md,
  },
  minimal: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  spinner: {
    marginTop: spacing.xl,
  },
});
