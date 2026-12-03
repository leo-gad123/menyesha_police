export const APP_NAME = 'MENYESHA SYSTEM';
export const APP_TAGLINE = 'Your Report. Your Community. Your Safety.';

const rawApiMode = process.env.EXPO_PUBLIC_API_MODE;
const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

export const API_BASE_URL = rawBaseUrl ? rawBaseUrl.replace(/\/+$/, '') : '';
export const API_MODE =
  rawApiMode === 'api' && API_BASE_URL ? 'api' : rawApiMode === 'mock' || !API_BASE_URL ? 'mock' : 'api';
export const IS_MOCK_MODE = API_MODE === 'mock';
export const API_TIMEOUT_MS = 30_000;

export const EMERGENCY_NUMBER = process.env.EXPO_PUBLIC_EMERGENCY_NUMBER?.trim() || '112';
export const POLICE_EMERGENCY_NUMBER =
  process.env.EXPO_PUBLIC_POLICE_EMERGENCY_NUMBER?.trim() || '113';
export const SUPPORT_EMAIL = 'support@menyesha.rw';
export const PRIVACY_EMAIL = 'privacy@menyesha.rw';

export const MOCK_MODE_LABEL = 'DEVELOPMENT MOCK';
export const MOCK_MODE_NOTICE =
  'Reports in this environment are stored only on this device. Nothing is sent to Rwanda National Police.';

export const MAX_EVIDENCE_PHOTOS = 4;
export const MIN_DESCRIPTION_LENGTH = 25;
export const MAX_DESCRIPTION_LENGTH = 1_200;
export const OTP_LENGTH = 6;
export const OTP_RESEND_SECONDS = 45;
export const DEFAULT_MAP_DELTA = {
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
} as const;
export const RWANDA_CENTER = {
  latitude: -1.9441,
  longitude: 30.0619,
} as const;
