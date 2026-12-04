import { useRef, useState, type ComponentProps } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, IconButton } from 'react-native-paper';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppButton } from '@/components/Buttons';
import { AppText } from '@/components/AppText';
import { AppLogo } from '@/components/AppLogo';
import type { TranslationKey } from '@/constants/i18n';
import { colors, radius, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';

type IconName = ComponentProps<typeof Icon>['source'];

const SLIDES: Array<{
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  icon: IconName;
}> = [
  { titleKey: 'onboarding1Title', bodyKey: 'onboarding1Body', icon: 'shield-alert-outline' },
  { titleKey: 'onboarding2Title', bodyKey: 'onboarding2Body', icon: 'map-marker-radius-outline' },
  { titleKey: 'onboarding3Title', bodyKey: 'onboarding3Body', icon: 'progress-check' },
  { titleKey: 'onboarding4Title', bodyKey: 'onboarding4Body', icon: 'star-four-points-outline' },
];

export default function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const { t, completeOnboarding } = useSettings();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const finish = async () => {
    await completeOnboarding();
    router.replace('/login');
  };

  const next = () => {
    if (index === SLIDES.length - 1) {
      void finish();
      return;
    }
    scrollRef.current?.scrollTo({ x: width * (index + 1), animated: true });
    setIndex(index + 1);
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    if (nextIndex !== index) {
      setIndex(nextIndex);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <AppLogo light />
          <IconButton
            icon="phone-alert-outline"
            iconColor={colors.accent}
            size={24}
            onPress={() => router.push('/emergency')}
            accessibilityLabel={t('emergency')}
          />
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          style={styles.scroll}
        >
          {SLIDES.map((slide, slideIndex) => (
            <View key={slide.titleKey} style={[styles.slide, { width }]}>
              <View style={styles.illustration}>
                <View style={styles.outerRing}>
                  <View style={styles.innerRing}>
                    <Icon source={slide.icon} size={64} color={colors.primaryDeep} />
                  </View>
                </View>
                <View style={[styles.badge, styles.badgeOne]}>
                  <Icon source="check" size={16} color={colors.success} />
                </View>
                <View style={[styles.badge, styles.badgeTwo]}>
                  <Icon source="map-marker" size={16} color={colors.secondary} />
                </View>
              </View>
              <View style={styles.copy}>
                <AppText variant="caption" color="rgba(255,255,255,0.65)" style={styles.step}>
                  {String(slideIndex + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
                </AppText>
                <AppText variant="display" color={colors.white} align="center">
                  {t(slide.titleKey)}
                </AppText>
                <AppText variant="body" color="rgba(255,255,255,0.76)" align="center">
                  {t(slide.bodyKey)}
                </AppText>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((slide, dotIndex) => (
              <View
                key={slide.titleKey}
                style={[styles.dot, dotIndex === index ? styles.dotActive : null]}
              />
            ))}
          </View>
          <AppButton onPress={next} tone="accent" icon={index === SLIDES.length - 1 ? 'arrow-right' : undefined}>
            {index === SLIDES.length - 1 ? t('getStarted') : t('next')}
          </AppButton>
          <AppButton mode="text" onPress={() => void finish()} style={styles.skip}>
            {t('skip')}
          </AppButton>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primaryDeep,
  },
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  scroll: {
    flex: 1,
  },
  slide: {
    paddingHorizontal: spacing.xxl,
    justifyContent: 'center',
    gap: spacing.xxxl,
  },
  illustration: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 260,
  },
  outerRing: {
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRing: {
    width: 166,
    height: 166,
    borderRadius: 83,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOne: {
    top: 20,
    right: 30,
  },
  badgeTwo: {
    bottom: 24,
    left: 30,
  },
  copy: {
    gap: spacing.md,
    alignItems: 'center',
  },
  step: {
    letterSpacing: 2,
  },
  footer: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: spacing.md,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.accent,
  },
  skip: {
    marginTop: -2,
  },
});
