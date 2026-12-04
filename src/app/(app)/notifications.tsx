import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { colors, radius, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { notificationsService } from '@/services/notificationsService';
import type { AppNotification } from '@/types';
import { getErrorMessage } from '@/utils/errors';
import { formatRelative } from '@/utils/format';

const typeMeta: Record<
  AppNotification['type'],
  { icon: 'clipboard-text-outline' | 'star-four-points-outline' | 'shield-alert-outline' | 'information-outline'; color: string; background: string }
> = {
  report_update: { icon: 'clipboard-text-outline', color: colors.secondary, background: colors.infoSoft },
  reward: { icon: 'star-four-points-outline', color: colors.warning, background: colors.warningSoft },
  security: { icon: 'shield-alert-outline', color: colors.danger, background: colors.dangerSoft },
  system: { icon: 'information-outline', color: colors.primary, background: colors.surfaceMuted },
};

export default function NotificationsScreen() {
  const { t } = useSettings();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setRefreshing(true);
      }
      try {
        const items = await notificationsService.list();
        setNotifications(items);
      } catch (caught) {
        showToast(getErrorMessage(caught), 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const unread = notifications.filter((item) => !item.read).length;

  const openNotification = async (notification: AppNotification) => {
    if (!notification.read) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, read: true } : item,
        ),
      );
      try {
        await notificationsService.markRead(notification.id);
      } catch (caught) {
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id ? { ...item, read: false } : item,
          ),
        );
        showToast(getErrorMessage(caught), 'error');
      }
    }
    if (notification.reportId) {
      router.push({ pathname: '/report/[id]', params: { id: notification.reportId } });
    }
  };

  const markAll = async () => {
    if (unread === 0) {
      return;
    }
    try {
      await notificationsService.markAllRead();
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
      showToast(t('markAllReadDone'), 'success');
    } catch (caught) {
      showToast(getErrorMessage(caught), 'error');
    }
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      contentContainerStyle={styles.content}
    >
      <ScreenHeader
        title={t('notifications')}
        subtitle={unread > 0 ? `${unread} unread` : 'You are all caught up'}
        showBack
        right={
          unread > 0 ? (
            <AppText variant="small" color={colors.secondary} onPress={() => void markAll()}>
              {t('markAllRead')}
            </AppText>
          ) : null
        }
      />
      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : notifications.length > 0 ? (
        <View style={styles.list}>
          {notifications.map((notification) => {
            const meta = typeMeta[notification.type];
            return (
              <Pressable
                key={notification.id}
                onPress={() => void openNotification(notification)}
                style={({ pressed }) => [
                  styles.item,
                  !notification.read ? styles.unread : null,
                  pressed ? styles.pressed : null,
                ]}
                accessibilityRole="button"
              >
                <View style={[styles.iconWrap, { backgroundColor: meta.background }]}>
                  <Icon source={meta.icon} size={20} color={meta.color} />
                </View>
                <View style={styles.copy}>
                  <View style={styles.titleRow}>
                    <AppText
                      variant={notification.read ? 'body' : 'bodyStrong'}
                      style={styles.title}
                      numberOfLines={2}
                    >
                      {notification.title}
                    </AppText>
                    {!notification.read ? <View style={styles.unreadDot} /> : null}
                  </View>
                  <AppText variant="small" style={styles.body}>
                    {notification.body}
                  </AppText>
                  <AppText variant="caption" style={styles.time}>
                    {formatRelative(notification.createdAt)}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <EmptyState
          icon="bell-sleep-outline"
          title={t('noNotifications')}
          body="Report updates and reward approvals will appear here."
        />
      )}

      {notifications.length > 0 && unread === 0 ? (
        <AppButton mode="text" onPress={() => void load(true)} icon="refresh">
          {t('refresh')}
        </AppButton>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxxl,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
  list: {
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  unread: {
    borderColor: '#BFD7F4',
    backgroundColor: '#F7FBFF',
  },
  pressed: {
    opacity: 0.82,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary,
  },
  body: {
    color: colors.textMuted,
  },
  time: {
    marginTop: 2,
  },
});
