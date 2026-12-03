import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { colors, radius, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface StatTileProps {
  label: string;
  value: string | number;
  icon: ComponentProps<typeof Icon>['source'];
  color?: string;
  background?: string;
  compact?: boolean;
}

export function StatTile({
  label,
  value,
  icon,
  color = colors.primary,
  background = colors.infoSoft,
  compact = false,
}: StatTileProps) {
  return (
    <View style={[styles.container, compact ? styles.compact : null]}>
      <View style={[styles.iconWrap, { backgroundColor: background }]}>
        <Icon source={icon} size={compact ? 17 : 20} color={color} />
      </View>
      <View style={styles.content}>
        <AppText variant={compact ? 'h3' : 'h1'} color={color} style={styles.value}>
          {value}
        </AppText>
        <AppText variant="caption" style={styles.label} numberOfLines={2}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minWidth: 140,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  compact: {
    padding: spacing.md,
    gap: spacing.sm,
    minWidth: 0,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: 1,
  },
  value: {
    fontSize: 25,
    lineHeight: 30,
  },
  label: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
