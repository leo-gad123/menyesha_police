import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Icon, TextInput } from 'react-native-paper';

import { DEFAULT_MAP_DELTA, RWANDA_CENTER } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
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
  const mapRef = useRef<MapView>(null);
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const region: Region = value
    ? {
        latitude: value.latitude,
        longitude: value.longitude,
        ...DEFAULT_MAP_DELTA,
      }
    : {
        ...RWANDA_CENTER,
        latitudeDelta: 0.16,
        longitudeDelta: 0.16,
      };

  useEffect(() => {
    if (value) {
      mapRef.current?.animateToRegion(
        { latitude: value.latitude, longitude: value.longitude, ...DEFAULT_MAP_DELTA },
        350,
      );
    }
  }, [value?.latitude, value?.longitude]);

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
      mapRef.current?.animateToRegion(
        { latitude: resolved.latitude, longitude: resolved.longitude, ...DEFAULT_MAP_DELTA },
        400,
      );
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '';
      setError(
        message === 'LOCATION_PERMISSION_DENIED'
          ? 'Location permission was denied. Tap the map to choose the incident location.'
          : 'Unable to read your location. Tap the map to choose the incident location.',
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
    setResolving(true);
    try {
      const results = await Location.geocodeAsync(query);
      const first = results[0];
      if (!first) {
        setError('No matching place was found. Try a district, sector or landmark.');
        return;
      }
      await resolvePoint(first.latitude, first.longitude);
      mapRef.current?.animateToRegion(
        { latitude: first.latitude, longitude: first.longitude, ...DEFAULT_MAP_DELTA },
        400,
      );
    } catch {
      setError('Place search is unavailable. Tap the map to set the location.');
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
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          onPress={(event) => {
            const { latitude, longitude } = event.nativeEvent.coordinate;
            void resolvePoint(latitude, longitude);
          }}
          showsUserLocation
          showsMyLocationButton={false}
          toolbarEnabled={false}
        >
          {value ? (
            <Marker
              coordinate={{ latitude: value.latitude, longitude: value.longitude }}
              draggable
              onDragEnd={(event) => {
                const { latitude, longitude } = event.nativeEvent.coordinate;
                void resolvePoint(latitude, longitude);
              }}
              pinColor={colors.danger}
            />
          ) : null}
        </MapView>

        <View style={styles.mapBadge}>
          <Icon source="gesture-tap" size={13} color={colors.primaryDark} />
          <AppText variant="caption" color={colors.primaryDark}>
            Tap map or drag the pin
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
