import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from 'react-native-paper';

import { colors, radius, spacing } from '@/constants/theme';
import type { GeoPoint } from '@/types';

import { AppText } from './AppText';
import { AppButton } from './Buttons';

interface LocationMapProps {
  region: GeoPoint & { latitudeDelta: number; longitudeDelta: number };
  value: GeoPoint | null;
  onSelect: (point: GeoPoint) => void;
}

export function LocationMap({ value, onSelect }: LocationMapProps) {
  const [latitude, setLatitude] = useState(() => (value ? String(value.latitude) : ''));
  const [longitude, setLongitude] = useState(() => (value ? String(value.longitude) : ''));
  const [error, setError] = useState<string | null>(null);

  const setCoordinates = () => {
    const point = { latitude: Number(latitude), longitude: Number(longitude) };
    if (
      !latitude.trim() ||
      !longitude.trim() ||
      !Number.isFinite(point.latitude) ||
      !Number.isFinite(point.longitude) ||
      point.latitude < -90 ||
      point.latitude > 90 ||
      point.longitude < -180 ||
      point.longitude > 180
    ) {
      setError('Enter valid latitude and longitude coordinates.');
      return;
    }
    setError(null);
    onSelect(point);
  };

  return (
    <View style={styles.fallback}>
      <AppText variant="caption" align="center">
        Map preview is unavailable in the browser. Search above, use your location, or enter coordinates.
      </AppText>
      <View style={styles.coordinateFields}>
        <TextInput
          mode="outlined"
          dense
          label="Latitude"
          value={latitude}
          onChangeText={setLatitude}
          keyboardType="decimal-pad"
          style={styles.coordinateInput}
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          theme={{ roundness: radius.md, colors: { background: colors.surface } }}
        />
        <TextInput
          mode="outlined"
          dense
          label="Longitude"
          value={longitude}
          onChangeText={setLongitude}
          onSubmitEditing={setCoordinates}
          keyboardType="decimal-pad"
          style={styles.coordinateInput}
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          theme={{ roundness: radius.md, colors: { background: colors.surface } }}
        />
      </View>
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
      <AppButton mode="outlined" compact onPress={setCoordinates} style={styles.coordinateButton}>
        Set coordinates
      </AppButton>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.surfaceMuted,
  },
  coordinateFields: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  coordinateInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
  },
  coordinateButton: {
    alignSelf: 'flex-start',
  },
});
