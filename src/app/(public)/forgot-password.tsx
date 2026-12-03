import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { MockModeBanner } from '@/components/MockModeBanner';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PasswordField, TextField } from '@/components/TextField';
import { OTP_LENGTH } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';
import { maskPhone } from '@/utils/format';
import { isValidPassword, isValidRwandanPhone } from '@/utils/validation';

export default function ForgotPasswordScreen() {
  const { requestPasswordReset, resetPassword } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [phase, setPhase] = useState<'request' | 'reset'>('request');
  const [phone, setPhone] = useState('');
  const [resetId, setResetId] = useState('');
  const [confirmedPhone, setConfirmedPhone] = useState('');
  const [devCode, setDevCode] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    setError(null);
    if (!isValidRwandanPhone(phone)) {
      setError(t('invalidPhone'));
      return;
    }
    setLoading(true);
    try {
      const challenge = await requestPasswordReset(phone.trim());
      setResetId(challenge.resetId);
      setConfirmedPhone(challenge.phone);
      setDevCode(challenge.devCode ?? '');
      setPhase('reset');
      showToast(t('sendCode'), 'success');
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    if (code.trim().length !== OTP_LENGTH) {
      setError(t('otpPlaceholder'));
      return;
    }
    if (!isValidPassword(password)) {
      setError(t('weakPassword'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('passwordMismatch'));
      return;
    }
    setLoading(true);
    try {
      await resetPassword(resetId, code.trim(), password);
      showToast(t('passwordChanged'), 'success');
      router.replace('/login');
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title={t('forgotPassword')}
        subtitle={phase === 'request' ? t('loginSubtitle') : t('verifyPhoneBody')}
        showBack
      />
      <MockModeBanner />

      <View style={styles.iconWrap}>
        <Icon source={phase === 'request' ? 'lock-reset' : 'shield-key-outline'} size={40} color={colors.primary} />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Icon source="alert-circle-outline" size={18} color={colors.danger} />
          <AppText variant="small" color={colors.danger} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}

      {phase === 'request' ? (
        <View style={styles.card}>
          <TextField
            label={t('phoneNumber')}
            value={phone}
            onChangeText={setPhone}
            placeholder="07XX XXX XXX"
            keyboardType="phone-pad"
            autoComplete="tel"
            left={<TextInput.Icon icon="phone-outline" />}
            required
          />
          <AppButton onPress={() => void handleRequest()} loading={loading} icon="send-outline">
            {t('sendCode')}
          </AppButton>
          <AppButton mode="text" onPress={() => router.replace('/login')}>
            {t('signIn')}
          </AppButton>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.phoneRow}>
            <Icon source="cellphone-check" size={18} color={colors.success} />
            <AppText variant="small">{maskPhone(confirmedPhone)}</AppText>
          </View>
          {devCode ? (
            <View style={styles.devCode}>
              <AppText variant="caption" color={colors.primaryDark}>
                {t('demoOtp')}
              </AppText>
              <AppText variant="h2" color={colors.primaryDark} selectable>
                {devCode}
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
            left={<TextInput.Icon icon="numeric" />}
          />
          <PasswordField
            label={t('password')}
            value={password}
            onChangeText={setPassword}
            helperText={t('passwordHint')}
            left={<TextInput.Icon icon="lock-outline" />}
          />
          <PasswordField
            label={t('confirmPassword')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            left={<TextInput.Icon icon="lock-check-outline" />}
          />
          <AppButton onPress={() => void handleReset()} loading={loading} icon="lock-check">
            {t('save')}
          </AppButton>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 28,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    flex: 1,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  devCode: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#E8D45D',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
});
