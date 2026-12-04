import { StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import { colors, spacing } from '@/constants/theme';
import { formatCoordinates } from '@/utils/geo';

import { AppText } from './AppText';

interface ReportLocationMapProps {
  latitude: number;
  longitude: number;
}

export function ReportLocationMap({ latitude, longitude }: ReportLocationMapProps) {
  return (
    <View style={styles.fallback}>
      <Icon source="map-marker-radius-outline" size={30} color={colors.primary} />
      <AppText variant="small" align="center">
        Map preview is unavailable in the browser
      </AppText>
      <AppText variant="caption" align="center" color={colors.primaryDark}>
        {formatCoordinates(latitude, longitude)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surfaceMuted,
  },
});
