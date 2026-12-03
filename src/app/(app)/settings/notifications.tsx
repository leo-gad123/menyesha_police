import { StyleSheet, View } from 'react-native';
import { Icon, Switch } from 'react-native-paper';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { colors, radius, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';

export default function NotificationSettingsScreen() {
  const { t, settings, setNotificationPreference } = useSettings();

  return (
    <Screen>
      <ScreenHeader title={t('notificationPreferences')} showBack />
      <View style={styles.card}>
        <ToggleRow
          icon="clipboard-text-outline"
          label="Report updates"
          body="Receipt, verification, officer assignment and resolution updates."
          value={settings.notifications.reportUpdates}
          onChange={(value) => void setNotificationPreference('reportUpdates', value)}
        />
        <ToggleRow
          icon="star-four-points-outline"
          label="Reward updates"
          body="Notify me when credits are approved, available or paid."
          value={settings.notifications.rewardUpdates}
          onChange={(value) => void setNotificationPreference('rewardUpdates', value)}
        />
        <ToggleRow
          icon="shield-alert-outline"
          label="Security alerts"
          body="Receive important community safety announcements."
          value={settings.notifications.securityAlerts}
          onChange={(value) => void setNotificationPreference('securityAlerts', value)}
        />
        <ToggleRow
          icon="cellphone-message"
          label="Push notifications"
          body="Allow notifications on this device. Critical emergency calls are always available."
          value={settings.notifications.pushEnabled}
          onChange={(value) => void setNotificationPreference('pushEnabled', value)}
          last
        />
      </View>
    </Screen>
  );
}

function ToggleRow({
  icon,
  label,
  body,
  value,
  onChange,
  last = false,
}: {
  icon: string;
  label: string;
  body: string;
  value: boolean;
  onChange: (value: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, last ? styles.rowLast : null]}>
      <View style={styles.iconWrap}>
        <Icon source={icon} size={19} color={colors.primary} />
      </View>
      <View style={styles.copy}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="small">{body}</AppText>
      </View>
      <Switch value={value} onValueChange={onChange} color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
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
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
