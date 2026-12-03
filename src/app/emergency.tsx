import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Screen } from '@/components/Screen';
import { EMERGENCY_NUMBER, POLICE_EMERGENCY_NUMBER } from '@/constants/config';
import { colors, radius, shadowStyle, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';

async function callNumber(number: string): Promise<void> {
  const url = `tel:${number}`;
  const supported = await Linking.canOpenURL(url);
  if (supported) {
    await Linking.openURL(url);
  }
}

export default function EmergencyScreen() {
  const { t } = useSettings();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Screen background={colors.primaryDeep} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))} style={styles.close}>
            <Icon source="close" size={24} color={colors.white} />
          </Pressable>
          <AppText variant="caption" color={colors.accent} style={styles.eyebrow}>
            {t('emergencyAccess')}
          </AppText>
        </View>

        <View style={styles.hero}>
          <View style={styles.iconWrap}>
            <Icon source="phone-alert" size={50} color={colors.primaryDeep} />
          </View>
          <AppText variant="display" color={colors.white} align="center">
            {t('emergencyTitle')}
          </AppText>
          <AppText variant="body" color="rgba(255,255,255,0.75)" align="center">
            {t('emergencyBody')}
          </AppText>
        </View>

        <View style={styles.cards}>
          <EmergencyCard
            number={EMERGENCY_NUMBER}
            title={t('callEmergency')}
            subtitle="Ambulance, fire or life-threatening emergency"
            tone="accent"
            onPress={() => void callNumber(EMERGENCY_NUMBER)}
          />
          <EmergencyCard
            number={POLICE_EMERGENCY_NUMBER}
            title={t('callPolice')}
            subtitle="Rwanda National Police emergency line"
            tone="light"
            onPress={() => void callNumber(POLICE_EMERGENCY_NUMBER)}
          />
        </View>

        <View style={styles.note}>
          <Icon source="information-outline" size={20} color={colors.accent} />
          <AppText variant="small" color="rgba(255,255,255,0.78)" style={styles.noteText}>
            {t('emergencyNote')}
          </AppText>
        </View>

        <AppText variant="caption" color="rgba(255,255,255,0.45)" align="center" style={styles.footnote}>
          Emergency calls are free. Your location may be shared automatically by your mobile network.
        </AppText>
      </Screen>
    </View>
  );
}

function EmergencyCard({
  number,
  title,
  subtitle,
  tone,
  onPress,
}: {
  number: string;
  title: string;
  subtitle: string;
  tone: 'accent' | 'light';
  onPress: () => void;
}) {
  const accent = tone === 'accent';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${number}`}
      style={({ pressed }) => [
        styles.callCard,
        accent ? styles.callCardAccent : styles.callCardLight,
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={styles.callLeft}>
        <View style={[styles.callIcon, accent ? styles.callIconDark : styles.callIconBlue]}>
          <Icon
            source={accent ? 'ambulance' : 'police-badge-outline'}
            size={28}
            color={accent ? colors.primaryDeep : colors.primary}
          />
        </View>
        <View style={styles.callCopy}>
          <AppText variant="caption" color={accent ? colors.primaryDark : colors.textMuted}>
            {title}
          </AppText>
          <AppText variant="h1" color={accent ? colors.primaryDeep : colors.primary}>
            {number}
          </AppText>
          <AppText variant="small" color={accent ? colors.primaryDark : colors.textMuted}>
            {subtitle}
          </AppText>
        </View>
      </View>
      <View style={[styles.callButton, accent ? styles.callButtonDark : styles.callButtonBlue]}>
        <Icon source="phone" size={24} color={colors.white} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primaryDeep,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginBottom: spacing.xxl,
  },
  close: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    letterSpacing: 1.2,
    fontWeight: '800',
  },
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xxxl,
  },
  iconWrap: {
    width: 104,
    height: 104,
    borderRadius: 36,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  cards: {
    gap: spacing.lg,
  },
  callCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadowStyle,
  },
  callCardAccent: {
    backgroundColor: colors.accent,
  },
  callCardLight: {
    backgroundColor: colors.surface,
  },
  callLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  callIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callIconDark: {
    backgroundColor: 'rgba(16, 29, 58, 0.1)',
  },
  callIconBlue: {
    backgroundColor: colors.infoSoft,
  },
  callCopy: {
    flex: 1,
    gap: 1,
  },
  callButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callButtonDark: {
    backgroundColor: colors.primaryDeep,
  },
  callButtonBlue: {
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginTop: spacing.xxl,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: spacing.lg,
  },
  noteText: {
    flex: 1,
  },
  footnote: {
    marginTop: spacing.xl,
  },
});
