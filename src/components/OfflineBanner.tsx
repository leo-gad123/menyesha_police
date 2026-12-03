import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { useNetwork } from '@/context/NetworkContext';
import { useSettings } from '@/context/SettingsContext';
import { colors, radius, spacing } from '@/constants/theme';

import { AppText } from './AppText';

export function OfflineBanner() {
  const { isOnline, isConnectionKnown } = useNetwork();
  const { t } = useSettings();

  if (!isConnectionKnown || isOnline) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Icon source="wifi-off" size={18} color={colors.warning} />
      <AppText variant="small" style={styles.text}>
        {t('offlineBanner')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#F3D9A4',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  text: {
    flex: 1,
    color: colors.warning,
  },
});
