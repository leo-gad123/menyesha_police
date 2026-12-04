import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, typography } from '@/constants/theme';

type Variant = keyof typeof typography;

interface AppTextProps extends Omit<ComponentProps<typeof Text>, 'style' | 'variant'> {
  variant?: Variant;
  color?: string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
}

const defaults: Record<Variant, TextStyle> = {
  display: { color: colors.text, ...typography.display },
  h1: { color: colors.text, ...typography.h1 },
  h2: { color: colors.text, ...typography.h2 },
  h3: { color: colors.text, ...typography.h3 },
  body: { color: colors.text, ...typography.body },
  bodyStrong: { color: colors.text, ...typography.bodyStrong },
  small: { color: colors.textMuted, ...typography.small },
  caption: { color: colors.textMuted, ...typography.caption },
  button: { color: colors.white, ...typography.button },
};

export function AppText({
  variant = 'body',
  color,
  align,
  style,
  children,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[defaults[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}
    >
      {children}
    </Text>
  );
}

export const textStyles = StyleSheet.create({
  center: { textAlign: 'center' },
  uppercaseCaption: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});
