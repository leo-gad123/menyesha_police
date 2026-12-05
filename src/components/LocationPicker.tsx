import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { Icon, TextInput } from 'react-native-paper';

import { DEFAULT_MAP_DELTA, RWANDA_CENTER } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
import { LocationMap } from '@/components/LocationMap';
import {
  getResolvedCurrentLocation,
  reverseGeocodeLocation,
  type ResolvedLocation,
} from '@/services/locationService';
import { formatCoordinates } from '@/utils/geo';

import { AppText } from './AppText';
import { AppButton } from './Buttons';

interface LocationPickerProps {
  value: ResolvedLocation | null;
  onChange: (location: ResolvedLocation) => void;
  height?: number;
  errorText?: string;
}

export function LocationPicker({
  value,
  onChange,
  height = 220,
  errorText,
}: LocationPickerProps) {
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const latitude = value?.latitude;
  const longitude = value?.longitude;
  const region = useMemo(() => {
    if (latitude !== undefined && longitude !== undefined) {
      return {
        latitude,
        longitude,
        ...DEFAULT_MAP_DELTA,
      };
    }
    return {
      ...RWANDA_CENTER,
      latitudeDelta: 0.16,
      longitudeDelta: 0.16,
    };
  }, [latitude, longitude]);

  const resolvePoint = async (latitude: number, longitude: number) => {
    setResolving(true);
    try {
      const resolved = await reverseGeocodeLocation({ latitude, longitude });
      onChange(resolved);
    } finally {
      setResolving(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    setError(null);
    setLocating(true);
    try {
      const resolved = await getResolvedCurrentLocation();
      onChange(resolved);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '';
      setError(
        message === 'LOCATION_PERMISSION_DENIED'
          ? 'Location permission was denied. Choose the incident location manually.'
          : 'Unable to read your location. Choose the incident location manually.',
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSearch = async () => {
    const query = search.trim();
    if (!query) {
      return;
    }
    setError(null);
    if (Platform.OS === 'web') {
      setError('Place search is unavailable. Set the location manually.');
      return;
    }
    setResolving(true);
    try {
      const results = await Location.geocodeAsync(query);
      const first = results[0];
      if (!first) {
        setError('No matching place was found. Try a district, sector or landmark.');
        return;
      }
      await resolvePoint(first.latitude, first.longitude);
    } catch {
      setError('Place search is unavailable. Set the location manually.');
    } finally {
      setResolving(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.searchRow}>
        <TextInput
          mode="outlined"
          dense
          placeholder="Search a place in Rwanda"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => void handleSearch()}
          returnKeyType="search"
          left={<TextInput.Icon icon="magnify" />}
          right={
            resolving ? (
              <TextInput.Icon icon={() => <ActivityIndicator size={16} color={colors.primary} />} />
            ) : (
              <TextInput.Icon icon="arrow-right" onPress={() => void handleSearch()} />
            )
          }
          style={styles.search}
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          theme={{ roundness: radius.md, colors: { background: colors.surface } }}
        />
      </View>

      <View style={[styles.mapWrap, { height }, errorText ? styles.mapError : null]}>
        <LocationMap
          region={region}
          value={value}
          onSelect={(point) => void resolvePoint(point.latitude, point.longitude)}
        />

        <View style={styles.mapBadge}>
          <Icon source="gesture-tap" size={13} color={colors.primaryDark} />
          <AppText variant="caption" color={colors.primaryDark}>
            Choose incident location
          </AppText>
        </View>

        <View style={styles.locateButton}>
          <AppButton
            mode="contained"
            compact
            onPress={() => void handleUseCurrentLocation()}
            loading={locating}
            icon="crosshairs-gps"
          >
            Use my location
          </AppButton>
        </View>
      </View>

      <View style={styles.locationInfo}>
        <Icon source="map-marker-check-outline" size={20} color={colors.primary} />
        <View style={styles.locationText}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {value?.label || (value ? 'Pinned location' : 'No incident location selected')}
          </AppText>
          <AppText variant="small">
            {value
              ? `${value.sector ? `${value.sector} · ` : ''}${value.district ? `${value.district} · ` : ''}${formatCoordinates(value.latitude, value.longitude)}`
              : 'Share a precise location so police can route your report.'}
          </AppText>
        </View>
      </View>

      {error || errorText ? (
        <View style={styles.errorRow}>
          <Icon source="alert-circle-outline" size={14} color={colors.danger} />
          <AppText variant="small" color={colors.danger} style={styles.errorText}>
            {error || errorText}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
  },
  searchRow: {
    zIndex: 2,
  },
  search: {
    backgroundColor: colors.surface,
    fontSize: 14,
  },
  mapWrap: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  mapError: {
    borderColor: colors.danger,
  },
  mapBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  locateButton: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  locationText: {
    flex: 1,
    gap: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  errorText: {
    flex: 1,
  },
});
