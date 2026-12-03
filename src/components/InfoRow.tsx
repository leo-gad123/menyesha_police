import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { colors, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface InfoRowProps {
  icon: ComponentProps<typeof Icon>['source'];
  label: string;
  value: string;
  valueColor?: string;
  last?: boolean;
}

export function InfoRow({ icon, label, value, valueColor, last = false }: InfoRowProps) {
  return (
    <View style={[styles.row, last ? styles.last : null]}>
      <View style={styles.iconWrap}>
        <Icon source={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.content}>
        <AppText variant="caption" style={styles.label}>
          {label}
        </AppText>
        <AppText variant="bodyStrong" color={valueColor} selectable>
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  last: {
    borderBottomWidth: 0,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  label: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
});
