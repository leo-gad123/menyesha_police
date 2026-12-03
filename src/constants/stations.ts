import { POLICE_EMERGENCY_NUMBER } from '@/constants/config';
import type { PoliceStation } from '@/types';

interface DistrictStationSeed {
  district: string;
  sector: string;
  name?: string;
  latitude: number;
  longitude: number;
}

const DISTRICT_STATION_SEEDS: DistrictStationSeed[] = [
  { district: 'Gasabo', sector: 'Kacyiru', name: 'Kacyiru Police Station', latitude: -1.9438, longitude: 30.0905 },
  { district: 'Kicukiro', sector: 'Kicukiro', name: 'Kicukiro Police Station', latitude: -1.9873, longitude: 30.1032 },
  { district: 'Nyarugenge', sector: 'Nyarugenge', name: 'Nyarugenge Police Station', latitude: -1.9536, longitude: 30.0588 },
  { district: 'Burera', sector: 'Butaro', latitude: -1.4582, longitude: 29.8332 },
  { district: 'Gakenke', sector: 'Gakenke', latitude: -1.7004, longitude: 29.7831 },
  { district: 'Gicumbi', sector: 'Byumba', latitude: -1.5791, longitude: 30.1049 },
  { district: 'Musanze', sector: 'Muhoza', latitude: -1.4989, longitude: 29.6347 },
  { district: 'Rulindo', sector: 'Base', latitude: -1.7622, longitude: 30.0491 },
  { district: 'Gisagara', sector: 'Ndora', latitude: -2.5221, longitude: 29.8324 },
  { district: 'Huye', sector: 'Huye', latitude: -2.5967, longitude: 29.7394 },
  { district: 'Kamonyi', sector: 'Runda', latitude: -1.9887, longitude: 29.8214 },
  { district: 'Muhanga', sector: 'Nyamabuye', latitude: -2.0845, longitude: 29.7569 },
  { district: 'Nyamagabe', sector: 'Gasaka', latitude: -2.4628, longitude: 29.4501 },
  { district: 'Nyanza', sector: 'Busasamana', latitude: -2.3514, longitude: 29.7509 },
  { district: 'Nyaruguru', sector: 'Ngoma', latitude: -2.5489, longitude: 29.6031 },
  { district: 'Ruhango', sector: 'Ruhango', latitude: -2.1583, longitude: 29.7801 },
  { district: 'Bugesera', sector: 'Nyamata', latitude: -2.2091, longitude: 30.1665 },
  { district: 'Gatsibo', sector: 'Gatsibo', latitude: -1.5912, longitude: 30.4318 },
  { district: 'Kayonza', sector: 'Mukarange', latitude: -1.8804, longitude: 30.6211 },
  { district: 'Kirehe', sector: 'Kirehe', latitude: -2.2797, longitude: 30.7088 },
  { district: 'Ngoma', sector: 'Kibungo', latitude: -2.1595, longitude: 30.5424 },
  { district: 'Nyagatare', sector: 'Nyagatare', latitude: -1.2938, longitude: 30.3274 },
  { district: 'Rwamagana', sector: 'Kigabiro', latitude: -1.9486, longitude: 30.4347 },
  { district: 'Karongi', sector: 'Bwishyura', latitude: -2.0697, longitude: 29.3498 },
  { district: 'Ngororero', sector: 'Ngororero', latitude: -1.8621, longitude: 29.6218 },
  { district: 'Nyabihu', sector: 'Mukamira', latitude: -1.6597, longitude: 29.5123 },
  { district: 'Nyamasheke', sector: 'Kagano', latitude: -2.3198, longitude: 29.1513 },
  { district: 'Rubavu', sector: 'Gisenyi', latitude: -1.6779, longitude: 29.2601 },
  { district: 'Rusizi', sector: 'Kamembe', latitude: -2.4846, longitude: 29.0032 },
  { district: 'Rutsiro', sector: 'Mushonyi', latitude: -1.9298, longitude: 29.3194 },
];

export const DISTRICT_COORDINATES: Record<string, { latitude: number; longitude: number }> =
  DISTRICT_STATION_SEEDS.reduce(
    (accumulator, seed) => {
      accumulator[seed.district] = { latitude: seed.latitude, longitude: seed.longitude };
      return accumulator;
    },
    {} as Record<string, { latitude: number; longitude: number }>,
  );

export const POLICE_STATIONS: PoliceStation[] = DISTRICT_STATION_SEEDS.map((seed) => ({
  id: `station-${seed.district.toLowerCase()}`,
  name: seed.name ?? `${seed.district} District Police Station`,
  district: seed.district,
  sector: seed.sector,
  address: `${seed.district} District, ${seed.sector} Sector, Rwanda`,
  phone: POLICE_EMERGENCY_NUMBER,
  latitude: seed.latitude,
  longitude: seed.longitude,
}));

export const NATIONAL_POLICE_STATION: PoliceStation = {
  id: 'station-national',
  name: 'Rwanda National Police',
  district: 'National',
  sector: 'Kacyiru',
  address: 'Kacyiru, Kigali, Rwanda',
  phone: POLICE_EMERGENCY_NUMBER,
  latitude: -1.9438,
  longitude: 30.0905,
};

export function getStationForDistrict(district?: string | null): PoliceStation {
  if (!district) {
    return NATIONAL_POLICE_STATION;
  }
  return (
    POLICE_STATIONS.find(
      (station) => station.district.toLowerCase() === district.toLowerCase(),
    ) ?? NATIONAL_POLICE_STATION
  );
}
