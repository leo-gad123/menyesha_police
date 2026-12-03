import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/constants/theme';
import { getInitials } from '@/utils/format';

import { AppText } from './AppText';

interface AvatarProps {
  uri?: string | null;
  name: string;
  size?: number;
}

export function Avatar({ uri, name, size = 56 }: AvatarProps) {
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, dimension]}
        contentFit="cover"
        transition={120}
        accessibilityLabel={`${name} profile photo`}
      />
    );
  }

  return (
    <View style={[styles.fallback, dimension]}>
      <AppText
        variant="h3"
        color={colors.white}
        style={{ fontSize: Math.max(13, size * 0.32), lineHeight: Math.max(16, size * 0.38) }}
      >
        {getInitials(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: colors.surfaceMuted,
  },
  fallback: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
