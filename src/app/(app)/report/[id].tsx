import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import MapView, { Marker } from 'react-native-maps';
import * as Clipboard from 'expo-clipboard';
import { Icon } from 'react-native-paper';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { EmptyState } from '@/components/EmptyState';
import { InfoRow } from '@/components/InfoRow';
import { MockModeBanner } from '@/components/MockModeBanner';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { getCategoryLabel, getCategoryMeta } from '@/constants/categories';
import { IS_MOCK_MODE } from '@/constants/config';
import { getStatusMeta } from '@/constants/statuses';
import { colors, radius, shadowStyle, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { reportService } from '@/services/reportService';
import type { Report } from '@/types';
import { getErrorMessage } from '@/utils/errors';
import { formatDateTime, formatRelative } from '@/utils/format';
import { formatCoordinates } from '@/utils/geo';
import { getLocationDescription } from '@/utils/report';

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function priorityColor(priority: Report['priority']): string {
  if (priority === 'high') {
    return colors.danger;
  }
  if (priority === 'important') {
    return colors.warning;
  }
  return colors.secondary;
}

export default function ReportDetailScreen() {
  const params = useLocalSearchParams();
  const reportId = getParam(params.id);
  const { t, language } = useSettings();
  const { showToast } = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const load = useCallback(
    async (refresh = false) => {
      if (!reportId) {
        setLoading(false);
        return;
      }
      if (refresh) {
        setRefreshing(true);
      }
      try {
        const result = await reportService.get(reportId);
        setReport(result);
        setError(null);
      } catch (caught) {
        setError(getErrorMessage(caught, t('reportNotFound')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [reportId, t],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const copyReference = async () => {
    if (!report) {
      return;
    }
    await Clipboard.setStringAsync(report.reference);
    showToast(t('copied'), 'success');
  };

  const shareReport = async () => {
    if (!report) {
      return;
    }
    await Share.share({
      message: `MENYESHA report ${report.reference}\nStatus: ${getStatusMeta(report.status).label}\nLocation: ${getLocationDescription(report)}`,
    });
  };

  if (loading && !report) {
    return (
      <Screen>
        <ScreenHeader title={t('incidentDetails')} showBack />
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  if (!report) {
    return (
      <Screen>
        <ScreenHeader title={t('incidentDetails')} showBack />
        <EmptyState
          icon="file-question-outline"
          title={t('reportNotFound')}
          body={error ?? undefined}
          action={<AppButton onPress={() => void load(true)}>{t('retry')}</AppButton>}
        />
      </Screen>
    );
  }

  const category = getCategoryMeta(report.category);
  const statusMeta = getStatusMeta(report.status);
  const progress = report.status === 'rejected' ? 0 : Math.min(1, statusMeta.step / 6);

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      contentContainerStyle={styles.content}
    >
      <ScreenHeader
        title={report.reference}
        subtitle={formatDateTime(report.createdAt)}
        showBack
        rightIcon="share-variant-outline"
        onRightPress={() => void shareReport()}
        rightAccessibilityLabel="Share report"
      />
      <MockModeBanner compact />

      <View style={styles.statusCard}>
        <View style={styles.statusTop}>
          <StatusBadge status={report.status} />
          <View style={styles.priorityPill}>
            <Icon source="flag-outline" size={13} color={priorityColor(report.priority)} />
            <AppText variant="caption" color={priorityColor(report.priority)}>
              {report.priority.toUpperCase()}
            </AppText>
          </View>
        </View>
        <AppText variant="h2">{statusMeta.label}</AppText>
        <AppText variant="small">{report.timeline[report.timeline.length - 1]?.message}</AppText>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progress * 100}%`,
                backgroundColor: report.status === 'rejected' ? colors.danger : statusMeta.color,
              },
            ]}
          />
        </View>
        <View style={styles.statusFooter}>
          <AppText variant="caption">
            {t('submittedOn')} {formatRelative(report.createdAt)}
          </AppText>
          <Pressable onPress={() => void copyReference()} style={styles.copyRef}>
            <Icon source="content-copy" size={13} color={colors.primary} />
            <AppText variant="caption" color={colors.primary}>
              {t('copied') === 'Copied' ? 'Copy reference' : 'Koporora'}
            </AppText>
          </Pressable>
        </View>
      </View>

      {report.status === 'rejected' && report.rejectionReason ? (
        <View style={styles.rejectionCard}>
          <Icon source="close-circle-outline" size={22} color={colors.danger} />
          <View style={styles.rejectionCopy}>
            <AppText variant="bodyStrong" color={colors.danger}>
              {t('rejectionReason')}
            </AppText>
            <AppText variant="small">{report.rejectionReason}</AppText>
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <AppText variant="h3" style={styles.cardTitle}>
          {t('incidentDetails')}
        </AppText>
        <InfoRow
          icon={category.icon}
          label={t('reportType')}
          value={getCategoryLabel(report.category, language)}
        />
        <InfoRow
          icon="clock-outline"
          label={t('timing')}
          value={report.timing === 'now' ? t('happeningNow') : t('happenedPreviously')}
        />
        <InfoRow
          icon="map-marker-outline"
          label={t('location')}
          value={getLocationDescription(report)}
          last
        />
      </View>

      <View style={styles.card}>
        <AppText variant="h3" style={styles.cardTitle}>
          {t('description')}
        </AppText>
        <AppText variant="body">{report.description}</AppText>
      </View>

      {report.photos.length > 0 ? (
        <View style={styles.card}>
          <AppText variant="h3" style={styles.cardTitle}>
            {t('evidence')} · {report.photos.length}
          </AppText>
          <View style={styles.photoGrid}>
            {report.photos.map((photo) => (
              <Pressable
                key={photo.id}
                onPress={() => setPhotoUri(photo.uri)}
                style={styles.photoWrap}
                accessibilityRole="imagebutton"
              >
                <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.mapCard}>
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: report.latitude,
            longitude: report.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}
          toolbarEnabled={false}
          scrollEnabled={false}
          zoomEnabled={false}
        >
          <Marker
            coordinate={{ latitude: report.latitude, longitude: report.longitude }}
            pinColor={colors.danger}
          />
        </MapView>
        <View style={styles.mapFooter}>
          <View style={styles.mapCopy}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {getLocationDescription(report)}
            </AppText>
            <AppText variant="small">{formatCoordinates(report.latitude, report.longitude)}</AppText>
          </View>
          <AppButton
            mode="outlined"
            compact
            onPress={() =>
              void Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${report.latitude},${report.longitude}`,
              )
            }
            icon="map-search-outline"
          >
            {t('openMap')}
          </AppButton>
        </View>
      </View>

      <View style={styles.card}>
        <AppText variant="h3" style={styles.cardTitle}>
          {t('station')}
        </AppText>
        <View style={styles.stationRow}>
          <View style={styles.stationIcon}>
            <Icon source="police-badge-outline" size={24} color={colors.primary} />
          </View>
          <View style={styles.stationCopy}>
            <AppText variant="bodyStrong">{report.station?.name ?? 'Not assigned yet'}</AppText>
            <AppText variant="small">{report.station?.address ?? t('stationAssignedNote')}</AppText>
            {report.officerName ? (
              <AppText variant="small" color={colors.success}>
                Officer: {report.officerName}
              </AppText>
            ) : null}
          </View>
        </View>
        {report.station?.phone ? (
          <AppButton
            mode="outlined"
            compact
            onPress={() => void Linking.openURL(`tel:${report.station?.phone}`)}
            icon="phone-outline"
          >
            {t('callStation')}
          </AppButton>
        ) : null}
      </View>

      <View style={styles.card}>
        <View style={styles.timelineHeader}>
          <AppText variant="h3">{t('timeline')}</AppText>
          {report.developmentMock ? (
            <AppText variant="caption" color={colors.warning}>
              MOCK
            </AppText>
          ) : null}
        </View>
        <View style={styles.timeline}>
          {report.timeline.map((event, index) => {
            const meta = getStatusMeta(event.status);
            const isLast = index === report.timeline.length - 1;
            return (
              <View key={event.id} style={styles.timelineItem}>
                <View style={styles.timelineRail}>
                  <View
                    style={[
                      styles.timelineDot,
                      { backgroundColor: isLast ? meta.color : colors.surfaceMuted },
                    ]}
                  >
                    <Icon
                      source={meta.icon}
                      size={13}
                      color={isLast ? colors.white : colors.textMuted}
                    />
                  </View>
                  {!isLast ? <View style={styles.timelineLine} /> : null}
                </View>
                <View style={[styles.timelineCopy, isLast ? null : styles.timelineCopySpaced]}>
                  <View style={styles.timelineTitleRow}>
                    <AppText variant="bodyStrong" style={styles.timelineTitle}>
                      {event.title}
                    </AppText>
                    <AppText variant="caption">{formatRelative(event.at)}</AppText>
                  </View>
                  <AppText variant="small">{event.message}</AppText>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.rewardRow}>
        <View style={styles.rewardIcon}>
          <Icon source="star-four-points-outline" size={22} color={colors.warning} />
        </View>
        <View style={styles.rewardCopy}>
          <AppText variant="caption" style={styles.rewardLabel}>
            {t('creditsEarned')}
          </AppText>
          <AppText variant="h3">
            {report.creditsAwarded ? `${report.creditsAwarded} credits` : 'Pending verification'}
          </AppText>
          <AppText variant="caption">{t('creditPolicyNote')}</AppText>
        </View>
      </View>

      {IS_MOCK_MODE ? (
        <AppButton
          mode="outlined"
          onPress={() => router.push('/demo/police-console')}
          icon="flask-outline"
          style={styles.demoButton}
        >
          {t('demoConsole')}
        </AppButton>
      ) : null}

      <Modal
        visible={Boolean(photoUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoUri(null)}
      >
        <View style={styles.viewer}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPhotoUri(null)} />
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.viewerImage} contentFit="contain" />
          ) : null}
          <Pressable style={styles.viewerClose} onPress={() => setPhotoUri(null)}>
            <Icon source="close" size={26} color={colors.white} />
          </Pressable>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.huge,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
  statusCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.lg,
    ...shadowStyle,
  },
  statusTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priorityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  statusFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  copyRef: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  rejectionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  rejectionCopy: {
    flex: 1,
    gap: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  cardTitle: {
    marginBottom: 0,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photoWrap: {
    width: '31.5%',
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  mapCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  map: {
    height: 180,
  },
  mapFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  mapCopy: {
    flex: 1,
    gap: 2,
  },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stationIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stationCopy: {
    flex: 1,
    gap: 2,
  },
  timelineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeline: {
    marginTop: spacing.xs,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  timelineRail: {
    width: 26,
    alignItems: 'center',
  },
  timelineDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  timelineCopy: {
    flex: 1,
    gap: 2,
    paddingBottom: spacing.sm,
  },
  timelineCopySpaced: {
    paddingBottom: spacing.lg,
  },
  timelineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timelineTitle: {
    flex: 1,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F3D9A4',
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  rewardIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(183,121,31,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardCopy: {
    flex: 1,
    gap: 2,
  },
  rewardLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  demoButton: {
    marginTop: spacing.xs,
  },
  viewer: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 24, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: '80%',
  },
  viewerClose: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
