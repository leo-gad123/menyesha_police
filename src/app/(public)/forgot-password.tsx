import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PasswordField, TextField } from '@/components/TextField';
import { OTP_LENGTH } from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';
import { maskEmail } from '@/utils/format';
import { isValidEmail, isValidPassword } from '@/utils/validation';

export default function ForgotPasswordScreen() {
  const { requestPasswordReset, resetPassword } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [phase, setPhase] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    setError(null);
    if (!email.trim() || !isValidEmail(email)) {
      setError(t('invalidEmail'));
      return;
    }
    setLoading(true);
    try {
      const challenge = await requestPasswordReset(email.trim());
      setResetEmail(challenge.email);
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
      await resetPassword(resetEmail, code.trim(), password);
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
        subtitle={phase === 'request' ? t('loginSubtitle') : t('verifyEmailBody')}
        showBack
      />
      <View style={styles.iconWrap}>
        <Icon source={phase === 'request' ? 'email-lock-outline' : 'shield-key-outline'} size={40} color={colors.primary} />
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
            label={t('emailAddress')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            left={<TextInput.Icon icon="email-outline" />}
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
            <Icon source="email-check-outline" size={18} color={colors.success} />
            <AppText variant="small">{maskEmail(resetEmail)}</AppText>
          </View>
          <TextField
            label={t('otpPlaceholder')}
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
            keyboardType="number-pad"
            maxLength={OTP_LENGTH}
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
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
});
