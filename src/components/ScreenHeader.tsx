import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { router } from 'expo-router';

import { colors, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  rightIcon?: ComponentProps<typeof IconButton>['icon'];
  onRightPress?: () => void;
  rightAccessibilityLabel?: string;
  bordered?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
  onBack,
  right,
  rightIcon,
  onRightPress,
  rightAccessibilityLabel,
  bordered = false,
}: ScreenHeaderProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/home');
    }
  };

  return (
    <View style={[styles.container, bordered ? styles.bordered : null]}>
      <View style={styles.row}>
        {showBack ? (
          <IconButton
            icon="arrow-left"
            size={22}
            iconColor={colors.text}
            onPress={handleBack}
            accessibilityLabel="Go back"
            style={styles.back}
          />
        ) : null}
        <View style={styles.titles}>
          <AppText variant="h2" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {right ??
          (rightIcon ? (
            <IconButton
              icon={rightIcon}
              size={22}
              iconColor={colors.primary}
              onPress={onRightPress}
              accessibilityLabel={rightAccessibilityLabel}
            />
          ) : null)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  back: {
    marginLeft: -8,
    marginRight: 2,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  subtitle: {
    color: colors.textMuted,
  },
  bordered: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
