import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

import type { ViewStyle } from 'react-native';

export const colors = {
  primary: '#20396D',
  primaryDark: '#16284E',
  primaryDeep: '#101D3A',
  secondary: '#0878C9',
  secondarySoft: '#DCEFFC',
  accent: '#F4D600',
  accentSoft: '#FFF8C2',
  white: '#FFFFFF',
  background: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceMuted: '#EDF2F8',
  text: '#17243F',
  textMuted: '#64708A',
  textOnPrimary: '#FFFFFF',
  border: '#DCE4EF',
  borderStrong: '#C5D0E0',
  success: '#1F8A5B',
  successSoft: '#E3F5EC',
  warning: '#B7791F',
  warningSoft: '#FFF3D6',
  danger: '#C62828',
  dangerSoft: '#FDEAEA',
  infoSoft: '#E8F2FB',
  overlay: 'rgba(10, 20, 40, 0.55)',
  mapOverlay: 'rgba(16, 29, 58, 0.82)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const shadowStyle: ViewStyle = {
  shadowColor: '#10203E',
  shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.08,
  shadowRadius: 12,
  elevation: 3,
};

export const elevatedShadowStyle: ViewStyle = {
  shadowColor: '#10203E',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.16,
  shadowRadius: 22,
  elevation: 8,
};

export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800' as const },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '800' as const },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 11, lineHeight: 15, fontWeight: '600' as const },
  button: { fontSize: 15, lineHeight: 20, fontWeight: '700' as const },
};

export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: radius.md,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.white,
    primaryContainer: colors.secondarySoft,
    onPrimaryContainer: colors.primaryDark,
    secondary: colors.secondary,
    onSecondary: colors.white,
    secondaryContainer: colors.infoSoft,
    onSecondaryContainer: colors.primary,
    tertiary: colors.accent,
    onTertiary: colors.primaryDark,
    tertiaryContainer: colors.accentSoft,
    onTertiaryContainer: colors.primaryDark,
    background: colors.background,
    onBackground: colors.text,
    surface: colors.surface,
    onSurface: colors.text,
    surfaceVariant: colors.surfaceMuted,
    onSurfaceVariant: colors.textMuted,
    outline: colors.borderStrong,
    outlineVariant: colors.border,
    error: colors.danger,
    onError: colors.white,
    errorContainer: colors.dangerSoft,
    onErrorContainer: colors.danger,
    elevation: {
      ...MD3LightTheme.colors.elevation,
      level1: colors.surface,
      level2: '#FAFBFD',
      level3: '#F7F9FC',
      level4: '#F4F7FB',
      level5: '#F0F4F9',
    },
  },
};
