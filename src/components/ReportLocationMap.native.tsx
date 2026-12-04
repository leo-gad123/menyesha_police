import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { colors } from '@/constants/theme';

interface ReportLocationMapProps {
  latitude: number;
  longitude: number;
}

export function ReportLocationMap({ latitude, longitude }: ReportLocationMapProps) {
  return (
    <MapView
      style={styles.map}
      initialRegion={{
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }}
      toolbarEnabled={false}
      scrollEnabled={false}
      zoomEnabled={false}
    >
      <Marker
        coordinate={{ latitude, longitude }}
        pinColor={colors.danger}
      />
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    height: 180,
  },
});
