import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';

type IconName = ComponentProps<typeof Icon>['source'];

export default function SettingsScreen() {
  const { t, language } = useSettings();
  const { user } = useAuth();

  return (
    <Screen>
      <ScreenHeader title={t('settings')} showBack />
      <View style={styles.card}>
        <SettingsRow
          icon="account-edit-outline"
          label={t('editProfile')}
          onPress={() => router.push('/settings/edit-profile')}
        />
        <SettingsRow
          icon="lock-reset"
          label={t('changePassword')}
          onPress={() => router.push('/settings/change-password')}
        />
        <SettingsRow
          icon="translate"
          label={t('language')}
          value={language === 'rw' ? 'Kinyarwanda' : language === 'sw' ? 'Kiswahili' : 'English'}
          onPress={() => router.push('/settings/language')}
        />
        <SettingsRow
          icon="bell-cog-outline"
          label={t('notificationPreferences')}
          onPress={() => router.push('/settings/notifications')}
        />
        <SettingsRow
          icon="shield-lock-outline"
          label={t('privacySettings')}
          onPress={() => router.push('/settings/privacy')}
          last
        />
      </View>

      <AppText variant="caption" style={styles.section}>
        {t('supportLegal')}
      </AppText>
      <View style={styles.card}>
        <SettingsRow
          icon="lifebuoy"
          label={t('helpSupport')}
          onPress={() => router.push('/settings/help')}
        />
        <SettingsRow
          icon="file-document-outline"
          label={t('termsConditions')}
          onPress={() => router.push('/settings/terms')}
          last
        />
      </View>

      <View style={styles.accountInfo}>
        <AppText variant="caption" style={styles.section}>
          {t('accountInformation')}
        </AppText>
        {user?.phone ? <AppText variant="small">{user.phone}</AppText> : null}
        <AppText variant="small">{user?.email || 'No email added'}</AppText>
      </View>
    </Screen>
  );
}

function SettingsRow({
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
      style={[styles.row, last ? styles.rowLast : null]}
      accessibilityRole="button"
    >
      <View style={styles.iconWrap}>
        <Icon source={icon} size={19} color={colors.primary} />
      </View>
      <AppText variant="body" style={styles.label}>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
  },
  section: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: 4,
  },
  accountInfo: {
    gap: spacing.xs,
    padding: spacing.sm,
  },
});
