import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { IS_MOCK_MODE, MOCK_MODE_LABEL, MOCK_MODE_NOTICE } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface MockModeBannerProps {
  compact?: boolean;
  dismissible?: boolean;
}

export function MockModeBanner({ compact = false }: MockModeBannerProps) {
  if (!IS_MOCK_MODE) {
    return null;
  }

  return (
    <View style={[styles.container, compact ? styles.compact : null]}>
      <View style={styles.iconWrap}>
        <Icon source="flask-outline" size={compact ? 16 : 20} color={colors.primaryDark} />
      </View>
      <View style={styles.content}>
        <AppText variant="caption" color={colors.primaryDark} style={styles.label}>
          {MOCK_MODE_LABEL}
        </AppText>
        {compact ? null : (
          <AppText variant="small" color={colors.primaryDark}>
            {MOCK_MODE_NOTICE}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#E8D45D',
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  compact: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(32, 57, 109, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 1,
  },
  label: {
    letterSpacing: 0.9,
    fontWeight: '800',
  },
});
