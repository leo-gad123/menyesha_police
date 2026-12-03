import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Icon, TouchableRipple } from 'react-native-paper';

import { getCategoryLabel, getCategoryMeta } from '@/constants/categories';
import { colors, radius, shadowStyle, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import type { Report } from '@/types';
import { formatRelative } from '@/utils/format';
import { getLocationDescription } from '@/utils/report';

import { AppText } from './AppText';
import { StatusBadge } from './StatusBadge';

interface ReportCardProps {
  report: Report;
  onPress?: () => void;
}

export function ReportCard({ report, onPress }: ReportCardProps) {
  const { language } = useSettings();
  const category = getCategoryMeta(report.category);
  const photo = report.photos[0];

  return (
    <TouchableRipple
      onPress={onPress}
      borderless
      style={styles.ripple}
      accessibilityRole="button"
      accessibilityLabel={`Report ${report.reference}`}
    >
      <View style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: category.softColor }]}>
          {photo ? (
            <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
          ) : (
            <Icon source={category.icon} size={24} color={category.color} />
          )}
        </View>
        <View style={styles.body}>
          <View style={styles.topRow}>
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
              {getCategoryLabel(report.category, language)}
            </AppText>
            <StatusBadge status={report.status} size="small" />
          </View>
          <AppText variant="small" numberOfLines={1}>
            {report.reference}
          </AppText>
          <View style={styles.metaRow}>
            <Icon source="map-marker-outline" size={13} color={colors.textMuted} />
            <AppText variant="small" numberOfLines={1} style={styles.meta}>
              {getLocationDescription(report)}
            </AppText>
          </View>
          <View style={styles.footer}>
            <AppText variant="caption" style={styles.time}>
              {formatRelative(report.createdAt)}
            </AppText>
            {report.creditsAwarded ? (
              <View style={styles.credits}>
                <Icon source="star-four-points-outline" size={12} color={colors.warning} />
                <AppText variant="caption" color={colors.warning}>
                  {report.creditsAwarded} credits
                </AppText>
              </View>
            ) : null}
            {report.developmentMock ? (
              <AppText variant="caption" color={colors.warning}>
                MOCK
              </AppText>
            ) : null}
          </View>
        </View>
        <Icon source="chevron-right" size={20} color={colors.borderStrong} />
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  ripple: {
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadowStyle,
    shadowOpacity: 0.03,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 1,
  },
  meta: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 4,
  },
  time: {
    color: colors.textMuted,
  },
  credits: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
});
