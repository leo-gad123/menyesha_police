import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { getStatusMeta } from '@/constants/statuses';
import type { ReportStatus } from '@/types';

import { AppText } from './AppText';

interface StatusBadgeProps {
  status: ReportStatus;
  size?: 'small' | 'regular';
}

export function StatusBadge({ status, size = 'regular' }: StatusBadgeProps) {
  const meta = getStatusMeta(status);
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: meta.background },
        size === 'small' ? styles.small : null,
      ]}
    >
      <Icon source={meta.icon} size={size === 'small' ? 13 : 15} color={meta.color} />
      <AppText
        variant="caption"
        color={meta.color}
        style={size === 'small' ? styles.smallText : null}
      >
        {size === 'small' ? meta.shortLabel : meta.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  small: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  smallText: {
    fontSize: 10,
    lineHeight: 14,
  },
});
