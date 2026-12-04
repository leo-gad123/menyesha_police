import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Icon, TextInput } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { EmptyState } from '@/components/EmptyState';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ReportCard } from '@/components/ReportCard';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useNetwork } from '@/context/NetworkContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getCategoryLabel } from '@/constants/categories';
import { offlineQueue } from '@/services/offlineQueue';
import { reportService } from '@/services/reportService';
import type { PendingReport, Report, ReportStatus } from '@/types';
import { getErrorMessage } from '@/utils/errors';
import { formatRelative } from '@/utils/format';
import { getLocationDescription } from '@/utils/report';

type FilterKey = 'all' | 'pending' | 'verified' | 'resolved' | 'rejected';

const FILTERS: Array<{ key: FilterKey; labelKey: 'allReports' | 'pendingFilter' | 'verifiedFilter' | 'resolvedFilter' | 'rejectedFilter' }> = [
  { key: 'all', labelKey: 'allReports' },
  { key: 'pending', labelKey: 'pendingFilter' },
  { key: 'verified', labelKey: 'verifiedFilter' },
  { key: 'resolved', labelKey: 'resolvedFilter' },
  { key: 'rejected', labelKey: 'rejectedFilter' },
];

const FILTER_STATUSES: Record<FilterKey, ReportStatus[] | null> = {
  all: null,
  pending: ['submitted', 'received', 'under_verification'],
  verified: ['verified', 'officer_assigned', 'action_in_progress'],
  resolved: ['resolved'],
  rejected: ['rejected'],
};

export default function ReportsScreen() {
  const { user } = useAuth();
  const { t, language } = useSettings();
  const { isOnline } = useNetwork();
  const { showToast } = useToast();
  const [reports, setReports] = useState<Report[]>([]);
  const [queued, setQueued] = useState<PendingReport[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const syncQueue = useCallback(async () => {
    if (!user || !isOnline || syncing) {
      return;
    }
    const items = await offlineQueue.list(user.id);
    if (items.length === 0) {
      return;
    }
    setSyncing(true);
    let sent = 0;
    for (const item of items) {
      try {
        await reportService.create(item.input);
        await offlineQueue.remove(item.localId);
        sent += 1;
      } catch (caught) {
        await offlineQueue.markAttempt(item.localId, getErrorMessage(caught));
      }
    }
    if (sent > 0) {
      showToast(`${sent} saved ${sent === 1 ? 'report' : 'reports'} sent successfully.`, 'success');
    }
    setSyncing(false);
  }, [isOnline, showToast, syncing, user]);

  const load = useCallback(
    async (refresh = false) => {
      if (!user) {
        return;
      }
      if (refresh) {
        setRefreshing(true);
      }
      const [reportResult, queueResult] = await Promise.allSettled([
        reportService.list(),
        offlineQueue.list(user.id),
      ]);
      if (reportResult.status === 'fulfilled') {
        setReports(reportResult.value);
      } else {
        showToast(getErrorMessage(reportResult.reason), 'error');
      }
      if (queueResult.status === 'fulfilled') {
        setQueued(queueResult.value);
      }
      setLoading(false);
      setRefreshing(false);
      if (isOnline && queueResult.status === 'fulfilled' && queueResult.value.length > 0) {
        await syncQueue();
        let refreshed: Report[] | null = null;
        try {
          refreshed = await reportService.list();
        } catch (caught) {
          showToast(getErrorMessage(caught), 'error');
        }
        const nextQueue = await offlineQueue.list(user.id);
        if (refreshed) {
          setReports(refreshed);
        }
        setQueued(nextQueue);
      }
    },
    [isOnline, showToast, syncQueue, user],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const statuses = FILTER_STATUSES[filter];
    const query = search.trim().toLowerCase();
    return reports.filter((report) => {
      if (statuses && !statuses.includes(report.status)) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = [
        report.reference,
        getCategoryLabel(report.category, language),
        report.description,
        getLocationDescription(report),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [filter, language, reports, search]);

  const hasActiveFilter = filter !== 'all' || search.trim().length > 0;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      contentContainerStyle={styles.content}
    >
      <ScreenHeader
        title={t('myReports')}
        subtitle={`${reports.length} ${reports.length === 1 ? 'report' : 'reports'} on this account`}
        rightIcon="shield-alert-outline"
        onRightPress={() => router.push('/emergency')}
        rightAccessibilityLabel={t('emergency')}
      />
      <OfflineBanner />

      <TextField
        placeholder={t('searchReports')}
        value={search}
        onChangeText={setSearch}
        left={<Icon source="magnify" size={20} color={colors.textMuted} />}
        right={
          search ? (
            <TextInput.Icon
              icon="close-circle"
              onPress={() => setSearch('')}
              accessibilityLabel={t('close')}
            />
          ) : undefined
        }
        style={styles.search}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        style={styles.filtersWrap}
      >
        {FILTERS.map((item) => (
          <Chip
            key={item.key}
            selected={filter === item.key}
            onPress={() => setFilter(item.key)}
            style={[styles.chip, filter === item.key ? styles.chipActive : null]}
            selectedColor={filter === item.key ? colors.white : colors.textMuted}
            textStyle={styles.chipText}
          >
            {t(item.labelKey)}
          </Chip>
        ))}
      </ScrollView>

      {queued.length > 0 ? (
        <View style={styles.queueSection}>
          <View style={styles.queueHeader}>
            <View style={styles.queueTitle}>
              <Icon source="cloud-off-outline" size={18} color={colors.warning} />
              <AppText variant="bodyStrong" color={colors.warning}>
                {queued.length} saved on this device
              </AppText>
            </View>
            <AppButton
              mode="outlined"
              compact
              onPress={() => {
                if (!isOnline) {
                  showToast(t('noInternet'));
                  return;
                }
                void syncQueue().then(() => load(true));
              }}
              loading={syncing}
              icon="cloud-upload-outline"
            >
              {t('retryUpload')}
            </AppButton>
          </View>
          {queued.map((item) => (
            <View key={item.localId} style={styles.queueItem}>
              <Icon source="clock-alert-outline" size={18} color={colors.warning} />
              <View style={styles.queueCopy}>
                <AppText variant="small" numberOfLines={1}>
                  {getCategoryLabel(item.input.category, language)} · saved {formatRelative(item.createdAt)}
                </AppText>
                <AppText variant="caption" color={colors.danger}>
                  {t('notSentToPolice')}
                </AppText>
                {item.lastError ? (
                  <AppText variant="caption" numberOfLines={1}>
                    {item.lastError}
                  </AppText>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : filtered.length > 0 ? (
        filtered.map((report) => (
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
          icon={hasActiveFilter ? 'file-search-outline' : 'clipboard-plus-outline'}
          title={hasActiveFilter ? t('noReportsTitle') : t('noReportsYet')}
          body={hasActiveFilter ? t('noReportsFilterBody') : t('noReportsBody')}
          action={
            hasActiveFilter ? (
              <AppButton
                mode="outlined"
                onPress={() => {
                  setFilter('all');
                  setSearch('');
                }}
              >
                {t('all')}
              </AppButton>
            ) : (
              <AppButton onPress={() => router.push('/report')}>{t('startReport')}</AppButton>
            )
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxl,
  },
  search: {
    marginBottom: spacing.sm,
  },
  filtersWrap: {
    marginBottom: spacing.lg,
    marginHorizontal: -spacing.xl,
  },
  filters: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  queueSection: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F3D9A4',
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  queueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  queueTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  queueCopy: {
    flex: 1,
    gap: 1,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
