export const APP_NAME = 'MENYESHA SYSTEM';
export const APP_TAGLINE = 'Your Report. Your Community. Your Safety.';

export const EMERGENCY_NUMBER = process.env.EXPO_PUBLIC_EMERGENCY_NUMBER?.trim() || '112';
export const POLICE_EMERGENCY_NUMBER =
  process.env.EXPO_PUBLIC_POLICE_EMERGENCY_NUMBER?.trim() || '113';
export const SUPPORT_EMAIL = 'support@menyesha.rw';
export const PRIVACY_EMAIL = 'privacy@menyesha.rw';

export const MAX_EVIDENCE_ITEMS = 4;
export const MAX_EVIDENCE_PHOTOS = MAX_EVIDENCE_ITEMS;
export const MAX_EVIDENCE_VIDEO_SECONDS = 30;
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
