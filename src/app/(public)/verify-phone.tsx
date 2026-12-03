import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { MockModeBanner } from '@/components/MockModeBanner';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { OTP_LENGTH, OTP_RESEND_SECONDS } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';
import { maskPhone } from '@/utils/format';

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export default function VerifyPhoneScreen() {
  const params = useLocalSearchParams();
  const verificationIdParam = getParam(params.verificationId);
  const phoneParam = getParam(params.phone);
  const devCodeParam = getParam(params.devCode);
  const { verifyPhone, resendRegistrationCode } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [verificationId, setVerificationId] = useState(verificationIdParam);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(devCodeParam);
  const [secondsLeft, setSecondsLeft] = useState(OTP_RESEND_SECONDS);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const maskedPhone = useMemo(
    () => (phoneParam ? maskPhone(phoneParam) : t('phoneNumber')),
    [phoneParam, t],
  );

  const handleVerify = async () => {
    setError(null);
    if (code.trim().length !== OTP_LENGTH) {
      setError(t('otpPlaceholder'));
      return;
    }
    setLoading(true);
    try {
      const user = await verifyPhone(verificationId, code.trim());
      showToast(t('phoneVerificationSuccess'), 'success');
      router.replace(user.profileCompleted ? '/home' : '/profile-setup');
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || resending) {
      return;
    }
    setResending(true);
    setError(null);
    try {
      const challenge = await resendRegistrationCode(verificationId);
      setVerificationId(challenge.verificationId);
      setDevCode(challenge.devCode ?? '');
      setSecondsLeft(OTP_RESEND_SECONDS);
      showToast(t('sendCode'), 'success');
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setResending(false);
    }
  };

  if (!verificationIdParam) {
    return (
      <Screen>
        <ScreenHeader title={t('verifyPhone')} showBack />
        <View style={styles.errorState}>
          <Icon source="alert-circle-outline" size={42} color={colors.danger} />
          <AppText variant="h3" align="center">
            {t('registerError')}
          </AppText>
          <AppButton onPress={() => router.replace('/register')}>{t('createAccount')}</AppButton>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={t('verifyPhone')} showBack />
      <MockModeBanner />
      <View style={styles.hero}>
        <View style={styles.iconWrap}>
          <Icon source="cellphone-message" size={38} color={colors.primary} />
        </View>
        <AppText variant="h2" align="center">
          {t('verifyPhone')}
        </AppText>
        <AppText variant="body" color={colors.textMuted} align="center">
          {t('verifyPhoneBody')} {maskedPhone}
        </AppText>
      </View>

      <View style={styles.card}>
        {devCode ? (
          <View style={styles.devCode}>
            <Icon source="test-tube" size={18} color={colors.primaryDark} />
            <View style={styles.devCodeText}>
              <AppText variant="caption" color={colors.primaryDark}>
                {t('demoOtp')}
              </AppText>
              <AppText variant="h2" color={colors.primaryDark} selectable>
                {devCode}
              </AppText>
            </View>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Icon source="alert-circle-outline" size={17} color={colors.danger} />
            <AppText variant="small" color={colors.danger} style={styles.errorText}>
              {error}
            </AppText>
          </View>
        ) : null}

        <TextField
          label={t('otpPlaceholder')}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          style={styles.otp}
          left={<TextInput.Icon icon="numeric" />}
        />

        <AppButton onPress={() => void handleVerify()} loading={loading} icon="check-decagram-outline">
          {t('verify')}
        </AppButton>

        <Pressable
          onPress={() => void handleResend()}
          disabled={secondsLeft > 0 || resending}
          style={styles.resend}
        >
          <AppText
            variant="small"
            color={secondsLeft > 0 ? colors.textMuted : colors.secondary}
            style={secondsLeft === 0 ? styles.resendActive : undefined}
          >
            {secondsLeft > 0 ? `${t('resendIn')} ${secondsLeft}s` : t('resendCode')}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  iconWrap: {
    width: 86,
    height: 86,
    borderRadius: 28,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  devCode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#E8D45D',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  devCodeText: {
    flex: 1,
  },
  otp: {
    textAlign: 'center',
    letterSpacing: 9,
    fontSize: 22,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    flex: 1,
  },
  resend: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  resendActive: {
    textDecorationLine: 'underline',
    fontWeight: '700',
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.huge,
  },
});
