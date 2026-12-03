import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Icon } from 'react-native-paper';

import { colors, radius } from '@/constants/theme';

interface AppButtonProps {
  children: ReactNode;
  onPress?: () => void;
  mode?: 'contained' | 'outlined' | 'text';
  loading?: boolean;
  disabled?: boolean;
  icon?: ComponentProps<typeof Icon>['source'];
  tone?: 'primary' | 'danger' | 'accent' | 'success';
  compact?: boolean;
  style?: ComponentProps<typeof Button>['style'];
  contentStyle?: ComponentProps<typeof Button>['contentStyle'];
  accessibilityLabel?: string;
}

export function AppButton({
  children,
  onPress,
  mode = 'contained',
  loading = false,
  disabled = false,
  icon,
  tone = 'primary',
  compact = false,
  style,
  contentStyle,
  accessibilityLabel,
}: AppButtonProps) {
  const color =
    tone === 'danger'
      ? colors.danger
      : tone === 'accent'
        ? colors.primaryDeep
        : tone === 'success'
          ? colors.success
          : colors.primary;
  const textColor =
    mode === 'contained' ? (tone === 'accent' ? colors.primaryDeep : colors.white) : color;

  return (
    <Button
      mode={mode}
      onPress={onPress}
      disabled={disabled || loading}
      icon={icon}
      loading={loading}
      accessibilityLabel={accessibilityLabel}
      buttonColor={mode === 'contained' ? (tone === 'accent' ? colors.accent : color) : undefined}
      textColor={textColor}
      style={[
        styles.button,
        compact ? styles.compact : null,
        mode === 'outlined' ? { borderColor: color, borderWidth: 1.4 } : null,
        style,
      ]}
      contentStyle={[styles.content, compact ? styles.compactContent : null, contentStyle]}
      labelStyle={styles.label}
    >
      {children}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  compact: {
    borderRadius: radius.sm,
  },
  content: {
    minHeight: 50,
    paddingHorizontal: 18,
  },
  compactContent: {
    minHeight: 40,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
