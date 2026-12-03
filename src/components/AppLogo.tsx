import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { APP_NAME, APP_TAGLINE } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface AppLogoProps {
  size?: 'small' | 'large';
  showTagline?: boolean;
  light?: boolean;
}

export function AppLogo({ size = 'large', showTagline = false, light = false }: AppLogoProps) {
  const large = size === 'large';
  return (
    <View style={styles.container}>
      <View style={[styles.mark, large ? styles.markLarge : styles.markSmall]}>
        <Icon
          source="shield-check-outline"
          size={large ? 44 : 28}
          color={colors.primaryDeep}
        />
      </View>
      <View style={styles.textWrap}>
        <AppText
          variant={large ? 'h1' : 'h3'}
          color={light ? colors.white : colors.primary}
          style={styles.title}
        >
          {APP_NAME}
        </AppText>
        {showTagline ? (
          <AppText variant="small" color={light ? '#D7E1F0' : colors.textMuted}>
            {APP_TAGLINE}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mark: {
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
  },
  markLarge: {
    width: 76,
    height: 76,
  },
  markSmall: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
  },
  textWrap: {
    flexShrink: 1,
    gap: 2,
  },
  title: {
    letterSpacing: 0.3,
  },
});
