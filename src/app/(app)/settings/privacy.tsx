import { StyleSheet, View } from 'react-native';
import { Icon, Switch } from 'react-native-paper';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { colors, radius, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';

export default function PrivacyScreen() {
  const { t, settings, setPrivacyPreference } = useSettings();
  const { showToast } = useToast();
  const updatePreference = (key: keyof typeof settings.privacy, value: boolean) => {
    void setPrivacyPreference(key, value).catch((error: unknown) =>
      showToast(getErrorMessage(error), 'error'),
    );
  };

  return (
    <Screen>
      <ScreenHeader title={t('privacySettings')} showBack />
      <View style={styles.note}>
        <Icon source="shield-lock-outline" size={21} color={colors.primary} />
        <AppText variant="small" style={styles.noteText}>
          {t('privacyNote')}
        </AppText>
      </View>
      <View style={styles.card}>
        <ToggleRow
          label="Share anonymous statistics"
          body="Help improve MENYESHA with anonymised usage and incident statistics."
          value={settings.privacy.shareStatistics}
          onChange={(value) => updatePreference('shareStatistics', value)}
        />
        <ToggleRow
          label="Share precise location with officers"
          body="Officers handling your report can see the exact incident location."
          value={settings.privacy.showPreciseLocationToOfficers}
          onChange={(value) => updatePreference('showPreciseLocationToOfficers', value)}
        />
        <ToggleRow
          label="Allow profile discovery"
          body="Allow other citizens to find your profile. This is off by default."
          value={settings.privacy.allowProfileDiscovery}
          onChange={(value) => updatePreference('allowProfileDiscovery', value)}
          last
        />
      </View>
    </Screen>
  );
}

function ToggleRow({
  label,
  body,
  value,
  onChange,
  last = false,
}: {
  label: string;
  body: string;
  value: boolean;
  onChange: (value: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, last ? styles.rowLast : null]}>
      <View style={styles.copy}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="small">{body}</AppText>
      </View>
      <Switch value={value} onValueChange={onChange} color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  noteText: {
    flex: 1,
  },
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
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
