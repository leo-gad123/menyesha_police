import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { colors, radius, spacing } from '@/constants/theme';
import type { Announcement } from '@/types';
import { formatRelative } from '@/utils/format';

import { AppText } from './AppText';

interface AnnouncementCardProps {
  announcement: Announcement;
}

const categoryMeta: Record<
  Announcement['category'],
  { icon: 'shield-check-outline' | 'account-group-outline' | 'alert-outline'; label: string }
> = {
  security: { icon: 'shield-check-outline', label: 'Security' },
  community: { icon: 'account-group-outline', label: 'Community' },
  advisory: { icon: 'alert-outline', label: 'Advisory' },
};

const priorityColor: Record<Announcement['priority'], string> = {
  info: colors.secondary,
  warning: colors.warning,
  critical: colors.danger,
};

export function AnnouncementCard({ announcement }: AnnouncementCardProps) {
  const meta = categoryMeta[announcement.category];
  const tone = priorityColor[announcement.priority];

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: `${tone}16` }]}>
          <Icon source={meta.icon} size={18} color={tone} />
        </View>
        <View style={styles.titleWrap}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {announcement.title}
          </AppText>
          <AppText variant="caption" style={styles.meta}>
            {meta.label} · {formatRelative(announcement.publishedAt)}
          </AppText>
        </View>
        {announcement.pinned ? <Icon source="pin" size={16} color={colors.warning} /> : null}
      </View>
      <AppText variant="small" style={styles.body}>
        {announcement.body}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  meta: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  body: {
    color: colors.textMuted,
  },
});
