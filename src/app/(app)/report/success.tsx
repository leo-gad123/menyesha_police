import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { MockModeBanner } from '@/components/MockModeBanner';
import { Screen } from '@/components/Screen';
import { colors, radius, shadowStyle, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { reportService } from '@/services/reportService';
import type { Report } from '@/types';

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export default function ReportSuccessScreen() {
  const params = useLocalSearchParams();
  const { t } = useSettings();
  const reportId = getParam(params.id);
  const referenceParam = getParam(params.reference);
  const queued = getParam(params.queued) === '1';
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    if (!reportId || queued) {
      return;
    }
    let active = true;
    reportService
      .get(reportId)
      .then((result) => {
        if (active) {
          setReport(result);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [queued, reportId]);

  return (
    <Screen edges={['top', 'bottom']} contentContainerStyle={styles.content}>
      <MockModeBanner compact />

      <View style={styles.hero}>
        <View style={[styles.iconOuter, queued ? styles.iconOuterQueued : null]}>
          <View style={[styles.iconInner, queued ? styles.iconInnerQueued : null]}>
            <Icon
              source={queued ? 'cloud-off-outline' : 'check-bold'}
              size={48}
              color={queued ? colors.warning : colors.success}
            />
          </View>
        </View>
        <AppText variant="display" align="center">
          {queued ? t('pendingSyncTitle') : t('reportSubmitted')}
        </AppText>
        <AppText variant="body" color={colors.textMuted} align="center">
          {queued ? t('pendingSyncBody') : t('reportSubmittedBody')}
        </AppText>
      </View>

      {queued ? (
        <View style={styles.warningCard}>
          <Icon source="information-outline" size={20} color={colors.warning} />
          <AppText variant="small" style={styles.warningText}>
            This report has not reached the police server. It is saved on this device and will be
            sent when a connection is available.
          </AppText>
        </View>
      ) : (
        <View style={styles.referenceCard}>
          <AppText variant="caption" style={styles.referenceLabel}>
            {t('referenceNumber')}
          </AppText>
          <AppText variant="h1" color={colors.primary} selectable>
            {report?.reference ?? referenceParam}
          </AppText>
          <View style={styles.divider} />
          <View style={styles.stationRow}>
            <View style={styles.stationIcon}>
              <Icon source="police-badge-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.stationCopy}>
              <AppText variant="caption" style={styles.stationLabel}>
                {t('assignedStation')}
              </AppText>
              <AppText variant="bodyStrong">
                {report?.station?.name ?? 'Routing to the nearest police station…'}
              </AppText>
            </View>
          </View>
        </View>
      )}

      <View style={styles.actions}>
        {queued ? (
          <AppButton
            onPress={() => router.replace('/reports')}
            icon="clipboard-text-outline"
          >
            {t('tabsReports')}
          </AppButton>
        ) : (
          <AppButton
            onPress={() =>
              router.replace({
                pathname: '/report/[id]',
                params: { id: report?.id ?? reportId },
              })
            }
            icon="progress-check"
          >
            {t('trackReport')}
          </AppButton>
        )}
        <AppButton mode="outlined" onPress={() => router.replace('/home')} icon="home-outline">
          {t('backHome')}
        </AppButton>
      </View>

      <View style={styles.policyNote}>
        <Icon source="star-four-points-outline" size={18} color={colors.warning} />
        <AppText variant="small" style={styles.policyText}>
          {t('creditPolicyNote')}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.huge,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
  },
  iconOuter: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  iconOuterQueued: {
    backgroundColor: colors.warningSoft,
  },
  iconInner: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconInnerQueued: {
    borderColor: colors.warning,
  },
  referenceCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.xs,
    ...shadowStyle,
  },
  referenceLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.9,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stationIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stationCopy: {
    flex: 1,
    gap: 1,
  },
  stationLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  actions: {
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F3D9A4',
    padding: spacing.lg,
  },
  warningText: {
    flex: 1,
    color: colors.warning,
  },
  policyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.sm,
  },
  policyText: {
    flex: 1,
  },
});
