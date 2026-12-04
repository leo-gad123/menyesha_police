import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { Badge, Icon, IconButton } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';

import { AnnouncementCard } from '@/components/AnnouncementCard';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AppButton } from '@/components/Buttons';
import { EmptyState } from '@/components/EmptyState';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ReportCard } from '@/components/ReportCard';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { StatTile } from '@/components/StatTile';
import { colors, radius, shadowStyle, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getAnnouncements } from '@/services/announcementsService';
import { notificationsService } from '@/services/notificationsService';
import { reportService } from '@/services/reportService';
import type { Announcement, AppNotification, DashboardStats, Report } from '@/types';
import { firstName, formatCredits } from '@/utils/format';
import { getErrorMessage } from '@/utils/errors';

function greetingKey(): 'hello' {
  return 'hello';
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setRefreshing(true);
      }
      const results = await Promise.allSettled([
        reportService.stats(),
        reportService.list(),
        getAnnouncements(),
        notificationsService.list(),
      ]);
      if (results[0].status === 'fulfilled') {
        setStats(results[0].value);
      }
      if (results[1].status === 'fulfilled') {
        setReports(results[1].value);
      }
      if (results[2].status === 'fulfilled') {
        setAnnouncements(results[2].value);
      }
      if (results[3].status === 'fulfilled') {
        setNotifications(results[3].value);
      }
      const failed = results.find((result) => result.status === 'rejected');
      if (failed?.status === 'rejected') {
        showToast(getErrorMessage(failed.reason), 'error');
      }
      setLoading(false);
      setRefreshing(false);
    },
    [showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const unread = notifications.filter((item) => !item.read).length;
  const latestReports = reports.slice(0, 3);
  const topAnnouncements = announcements.slice(0, 2);

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      contentContainerStyle={styles.content}
    >
      <View style={styles.header}>
        <View style={styles.identity}>
          <Avatar uri={user?.avatarUri} name={user?.fullName ?? 'Citizen'} size={46} />
          <View style={styles.greeting}>
            <AppText variant="small">{t(greetingKey())}</AppText>
            <AppText variant="h2" numberOfLines={1}>
              {user ? firstName(user.fullName) : t('welcomeBack')}
            </AppText>
          </View>
        </View>
        <View>
          <IconButton
            icon="bell-outline"
            size={23}
            iconColor={colors.text}
            onPress={() => router.push('/notifications')}
            accessibilityLabel={t('notifications')}
            style={styles.bell}
          />
          {unread > 0 ? (
            <Badge size={17} style={styles.badge}>
              {unread > 9 ? '9+' : unread}
            </Badge>
          ) : null}
        </View>
      </View>

      <OfflineBanner />

      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <View style={styles.heroEyebrow}>
            <Icon source="shield-check-outline" size={15} color={colors.accent} />
            <AppText variant="caption" color={colors.accent} style={styles.heroEyebrowText}>
              {t('tagline')}
            </AppText>
          </View>
          <AppText variant="h1" color={colors.white}>
            {t('reportIncident')}
          </AppText>
          <AppText variant="small" color="rgba(255,255,255,0.72)">
            {t('stationAssignedNote')}
          </AppText>
          <View style={styles.heroActions}>
            <AppButton
              tone="accent"
              compact
              onPress={() => router.push('/report')}
              icon="plus"
              style={styles.heroButton}
            >
              {t('startReport')}
            </AppButton>
            <AppButton
              mode="outlined"
              compact
              onPress={() => router.push('/emergency')}
              icon="phone-alert-outline"
              style={styles.emergencyButton}
            >
              {t('emergency')}
            </AppButton>
          </View>
        </View>
        <Image
          source={require('../../../../assets/images.jpg')}
          style={styles.heroGraphic}
          resizeMode="cover"
          accessibilityLabel="Rwanda National Police badge"
        />
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <StatTile
            label={t('totalReports')}
            value={stats?.totalReports ?? '—'}
            icon="clipboard-text-outline"
            compact
          />
          <StatTile
            label={t('approvedReports')}
            value={stats?.approvedReports ?? '—'}
            icon="check-decagram-outline"
            color={colors.success}
            background={colors.successSoft}
            compact
          />
        </View>
        <View style={styles.statsRow}>
          <StatTile
            label={t('pendingReports')}
            value={stats?.pendingReports ?? '—'}
            icon="progress-clock"
            color={colors.warning}
            background={colors.warningSoft}
            compact
          />
          <StatTile
            label={t('availableCredits')}
            value={formatCredits(stats?.availableCredits ?? 0)}
            icon="star-four-points-outline"
            color={colors.primary}
            background={colors.accentSoft}
            compact
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={t('recentReports')}
          action={
            <AppText variant="small" color={colors.secondary} onPress={() => router.push('/reports')}>
              {t('viewAll')}
            </AppText>
          }
        />
        {loading ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : latestReports.length > 0 ? (
          latestReports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              onPress={() =>
                router.push({ pathname: '/report/[id]', params: { id: report.id } })
              }
            />
          ))
        ) : (
          <EmptyState
            icon="clipboard-plus-outline"
            title={t('noReportsYet')}
            body={t('noReportsBody')}
            action={<AppButton onPress={() => router.push('/report')}>{t('startReport')}</AppButton>}
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('securityAnnouncements')} />
        {topAnnouncements.length > 0 ? (
          topAnnouncements.map((announcement) => (
            <AnnouncementCard key={announcement.id} announcement={announcement} />
          ))
        ) : (
          <AppText variant="small">No announcements at the moment.</AppText>
        )}
      </View>

      <View style={styles.guidelineCard}>
        <View style={styles.guidelineIcon}>
          <Icon source="lightbulb-on-outline" size={23} color={colors.warning} />
        </View>
        <View style={styles.guidelineCopy}>
          <AppText variant="bodyStrong">{t('reportingGuidelines')}</AppText>
          <AppText variant="small">{t('reportGuidelinesBody')}</AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  greeting: {
    flex: 1,
    gap: 0,
  },
  bell: {
    margin: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: colors.danger,
  },
  hero: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    ...shadowStyle,
  },
  heroCopy: {
    flex: 1,
    gap: spacing.sm,
    zIndex: 1,
  },
  heroEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroEyebrowText: {
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    fontWeight: '800',
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  heroButton: {
    borderRadius: radius.sm,
  },
  emergencyButton: {
    borderColor: 'rgba(255,255,255,0.4)',
  },
  heroGraphic: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2,
    borderColor: colors.accent,
    marginRight: -12,
    overflow: 'hidden',
  },
  statsGrid: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  section: {
    marginBottom: spacing.xl,
  },
  loader: {
    paddingVertical: spacing.xl,
  },
  guidelineCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F3D9A4',
    padding: spacing.lg,
  },
  guidelineIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(183,121,31,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guidelineCopy: {
    flex: 1,
    gap: 3,
  },
});
