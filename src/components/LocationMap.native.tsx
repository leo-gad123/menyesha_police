import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { colors } from '@/constants/theme';
import type { GeoPoint } from '@/types';

interface LocationMapProps {
  region: GeoPoint & { latitudeDelta: number; longitudeDelta: number };
  value: GeoPoint | null;
  onSelect: (point: GeoPoint) => void;
}

export function LocationMap({ region, value, onSelect }: LocationMapProps) {
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    mapRef.current?.animateToRegion(region, 350);
  }, [region]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      onPress={(event) => onSelect(event.nativeEvent.coordinate)}
      showsUserLocation
      showsMyLocationButton={false}
      toolbarEnabled={false}
    >
      {value ? (
        <Marker
          coordinate={{ latitude: value.latitude, longitude: value.longitude }}
          draggable
          onDragEnd={(event) => onSelect(event.nativeEvent.coordinate)}
          pinColor={colors.danger}
        />
      ) : null}
    </MapView>
  );
}
