import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { getDistrictsForProvince, PROVINCES } from '@/constants/rwanda';
import type { GeoPoint } from '@/types';

export interface ResolvedLocation extends GeoPoint {
  label?: string;
  district?: string;
  sector?: string;
  accuracy?: number | null;
}

const ALL_DISTRICTS = PROVINCES.flatMap((province) => getDistrictsForProvince(province));

function findDistrictInText(value: string | null | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const normalized = value.toLowerCase();
  return ALL_DISTRICTS.find((district) => normalized.includes(district.toLowerCase()));
}

export async function requestLocationPermission(): Promise<boolean> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) {
    return true;
  }
  const requested = await Location.requestForegroundPermissionsAsync();
  return requested.granted;
}

export async function getCurrentLocation(): Promise<ResolvedLocation> {
  const granted = await requestLocationPermission();
  if (!granted) {
    throw new Error('LOCATION_PERMISSION_DENIED');
  }
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
  };
}

export async function reverseGeocodeLocation(point: GeoPoint): Promise<ResolvedLocation> {
  if (Platform.OS === 'web') {
    return point;
  }

  try {
    const results = await Location.reverseGeocodeAsync(point);
    const result = results[0];
    if (!result) {
      return point;
    }
    const district =
      findDistrictInText(result.district) ??
      findDistrictInText(result.subregion) ??
      findDistrictInText(result.city) ??
      findDistrictInText(result.region) ??
      findDistrictInText(result.name);
    const labelParts = [result.name, result.street, result.district ?? result.subregion, result.city].filter(
      (part, index, parts): part is string =>
        Boolean(part) && parts.indexOf(part) === index,
    );
    return {
      ...point,
      sector: result.subregion ?? result.district ?? undefined,
      district,
      label: labelParts.slice(0, 3).join(', ') || undefined,
    };
  } catch {
    return point;
  }
}

export async function getResolvedCurrentLocation(): Promise<ResolvedLocation> {
  const point = await getCurrentLocation();
  return reverseGeocodeLocation(point);
}
