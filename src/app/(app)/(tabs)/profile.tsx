import type { ComponentProps } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AppButton } from '@/components/Buttons';
import { MockModeBanner } from '@/components/MockModeBanner';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { IS_MOCK_MODE } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { formatDate, maskPhone } from '@/utils/format';

type IconName = ComponentProps<typeof Icon>['source'];

export default function ProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const { t, language } = useSettings();

  const confirmLogout = () => {
    Alert.alert(t('logout'), t('logoutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'),
        style: 'destructive',
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  return (
    <Screen
      contentContainerStyle={styles.content}
      onRefresh={() => void refreshUser()}
      refreshing={false}
    >
      <ScreenHeader title={t('profile')} subtitle={t('myAccount')} />
      <MockModeBanner compact />

      <View style={styles.profileCard}>
        <Avatar uri={user?.avatarUri} name={user?.fullName ?? 'Citizen'} size={76} />
        <View style={styles.profileCopy}>
          <AppText variant="h2" numberOfLines={2}>
            {user?.fullName ?? 'Citizen'}
          </AppText>
          <AppText variant="small">{user ? maskPhone(user.phone) : ''}</AppText>
          <View style={styles.verifiedRow}>
            <Icon
              source={user?.phoneVerified ? 'check-decagram' : 'alert-circle-outline'}
              size={15}
              color={user?.phoneVerified ? colors.success : colors.warning}
            />
            <AppText
              variant="caption"
              color={user?.phoneVerified ? colors.success : colors.warning}
            >
              {user?.phoneVerified ? t('verifiedAccount') : t('unverifiedAccount')}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.locationCard}>
        <View style={styles.locationIcon}>
          <Icon source="map-marker-radius-outline" size={21} color={colors.primary} />
        </View>
        <View style={styles.locationCopy}>
          <AppText variant="caption" style={styles.locationLabel}>
            {t('profileInformation')}
          </AppText>
          <AppText variant="bodyStrong">
            {[user?.sector, user?.district, user?.province].filter(Boolean).join(', ') || '—'}
          </AppText>
        </View>
        <AppText variant="small" color={colors.textMuted}>
          {t('memberSince')} {user ? formatDate(user.createdAt) : '—'}
        </AppText>
      </View>

      <View style={styles.actionRow}>
        <AppButton
          mode="outlined"
          compact
          onPress={() => router.push('/settings/edit-profile')}
          icon="account-edit-outline"
          style={styles.actionButton}
        >
          {t('editProfile')}
        </AppButton>
        <AppButton
          mode="outlined"
          compact
          onPress={() => router.push('/notifications')}
          icon="bell-outline"
          style={styles.actionButton}
        >
          {t('notifications')}
        </AppButton>
      </View>

      <MenuGroup title={t('myAccount')}>
        <MenuRow
          icon="account-edit-outline"
          label={t('editProfile')}
          onPress={() => router.push('/settings/edit-profile')}
        />
        <MenuRow
          icon="lock-reset"
          label={t('changePassword')}
          onPress={() => router.push('/settings/change-password')}
        />
        <MenuRow
          icon="translate"
          label={t('language')}
          value={language === 'rw' ? 'Kinyarwanda' : 'English'}
          onPress={() => router.push('/settings/language')}
        />
        <MenuRow
          icon="bell-cog-outline"
          label={t('notificationPreferences')}
          onPress={() => router.push('/settings/notifications')}
          last
        />
      </MenuGroup>

      <MenuGroup title={t('preferences')}>
        <MenuRow
          icon="shield-lock-outline"
          label={t('privacySettings')}
          onPress={() => router.push('/settings/privacy')}
        />
        <MenuRow
          icon="phone-alert-outline"
          label={t('emergencyAccess')}
          value="112 / 113"
          onPress={() => router.push('/emergency')}
          last
        />
      </MenuGroup>

      <MenuGroup title={t('supportLegal')}>
        <MenuRow
          icon="lifebuoy"
          label={t('helpSupport')}
          onPress={() => router.push('/settings/help')}
        />
        <MenuRow
          icon="file-document-outline"
          label={t('termsConditions')}
          onPress={() => router.push('/settings/terms')}
          last
        />
      </MenuGroup>

      {IS_MOCK_MODE ? (
        <MenuGroup title={t('developmentTools')}>
          <MenuRow
            icon="flask-outline"
            label={t('demoConsole')}
            value="DEVELOPMENT"
            onPress={() => router.push('/demo/police-console')}
            last
          />
        </MenuGroup>
      ) : null}

      <Pressable
        onPress={confirmLogout}
        style={styles.logoutButton}
        accessibilityRole="button"
      >
        <Icon source="logout" size={20} color={colors.danger} />
        <AppText variant="bodyStrong" color={colors.danger}>
          {t('logout')}
        </AppText>
      </Pressable>

      <AppText variant="caption" align="center" style={styles.version}>
        MENYESHA SYSTEM · v1.0.0 {IS_MOCK_MODE ? '· DEVELOPMENT MOCK' : ''}
      </AppText>
    </Screen>
  );
}

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="caption" style={styles.groupTitle}>
        {title}
      </AppText>
      <View style={styles.groupCard}>{children}</View>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  value,
  onPress,
  last = false,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, last ? styles.menuRowLast : null, pressed ? styles.pressed : null]}
      accessibilityRole="button"
    >
      <View style={styles.menuIcon}>
        <Icon source={icon} size={19} color={colors.primary} />
      </View>
      <AppText variant="body" style={styles.menuLabel}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="small" color={colors.textMuted}>
          {value}
        </AppText>
      ) : null}
      <Icon source="chevron-right" size={19} color={colors.borderStrong} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.huge,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  profileCopy: {
    flex: 1,
    gap: 3,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  locationIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationCopy: {
    flex: 1,
    gap: 1,
  },
  locationLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  actionButton: {
    flex: 1,
  },
  group: {
    marginBottom: spacing.lg,
  },
  groupTitle: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F3C4C4',
    backgroundColor: colors.dangerSoft,
  },
  version: {
    marginTop: spacing.xl,
    color: colors.textMuted,
  },
});
