import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppText } from '@/components/AppText';
import { AppLogo } from '@/components/AppLogo';
import { AppButton } from '@/components/Buttons';
import { MockModeBanner } from '@/components/MockModeBanner';
import { PasswordField, TextField } from '@/components/TextField';
import { Screen } from '@/components/Screen';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';
import { isValidRwandanPhone } from '@/utils/validation';

export default function LoginScreen() {
  const { login } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError(null);
    if (!phone.trim() || !password) {
      setError(t('requiredField'));
      return;
    }
    if (!isValidRwandanPhone(phone)) {
      setError(t('invalidPhone'));
      return;
    }
    setLoading(true);
    try {
      const user = await login({ phone: phone.trim(), password });
      showToast(t('welcomeBack'), 'success');
      router.replace(user.profileCompleted ? '/home' : '/profile-setup');
    } catch (caught) {
      setError(getErrorMessage(caught, t('loginError')));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setPhone('0788000000');
    setPassword('Menyesha#2026');
    setError(null);
  };

  return (
    <Screen contentContainerStyle={styles.content}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <AppLogo />
        <Pressable
          onPress={() => router.push('/emergency')}
          style={styles.emergencyLink}
          accessibilityRole="button"
        >
          <Icon source="phone-alert-outline" size={18} color={colors.danger} />
          <AppText variant="small" color={colors.danger} style={styles.emergencyText}>
            {t('emergency')}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.heading}>
        <AppText variant="display">{t('loginTitle')}</AppText>
        <AppText variant="body" color={colors.textMuted}>
          {t('loginSubtitle')}
        </AppText>
      </View>

      <MockModeBanner />

      {error ? (
        <View style={styles.errorBox}>
          <Icon source="alert-circle-outline" size={18} color={colors.danger} />
          <AppText variant="small" color={colors.danger} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}

      <View style={styles.form}>
        <TextField
          label={t('phoneNumber')}
          value={phone}
          onChangeText={setPhone}
          placeholder="07XX XXX XXX"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          left={<TextInput.Icon icon="phone-outline" />}
          required
        />
        <PasswordField
          label={t('password')}
          value={password}
          onChangeText={setPassword}
          left={<TextInput.Icon icon="lock-outline" />}
          required
        />
        <Pressable
          onPress={() => router.push('/forgot-password')}
          style={styles.forgot}
          accessibilityRole="button"
        >
          <AppText variant="small" color={colors.secondary} style={styles.forgotText}>
            {t('forgotPassword')}
          </AppText>
        </Pressable>
        <AppButton onPress={() => void handleLogin()} loading={loading} icon="login">
          {t('signIn')}
        </AppButton>
        <View style={styles.demoBox}>
          <View style={styles.demoHeader}>
            <Icon source="test-tube" size={18} color={colors.primary} />
            <AppText variant="bodyStrong">{t('demoCredentials')}</AppText>
          </View>
          <AppText variant="small">{t('demoCredentialsBody')}</AppText>
          <AppButton mode="outlined" compact onPress={fillDemo} icon="account-arrow-right-outline">
            {t('demoAccount')}
          </AppButton>
        </View>
      </View>

      <View style={styles.footer}>
        <AppText variant="small" align="center">
          {t('noAccount')}{' '}
          <AppText
            variant="small"
            color={colors.secondary}
            onPress={() => router.push('/register')}
            style={styles.link}
          >
            {t('createAccount')}
          </AppText>
        </AppText>
        <Pressable
          onPress={() => router.push('/emergency')}
          style={styles.emergencyFooter}
          accessibilityRole="button"
        >
          <Icon source="shield-alert-outline" size={15} color={colors.textMuted} />
          <AppText variant="small">{t('emergencyAccess')}</AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.huge,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    marginBottom: spacing.xxl,
  },
  emergencyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSoft,
  },
  emergencyText: {
    fontWeight: '700',
  },
  heading: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  form: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  forgot: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
    marginBottom: spacing.sm,
  },
  forgotText: {
    fontWeight: '700',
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
  demoBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.infoSoft,
    gap: spacing.sm,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  footer: {
    marginTop: spacing.xxl,
    alignItems: 'center',
    gap: spacing.lg,
  },
  link: {
    textDecorationLine: 'underline',
    fontWeight: '700',
  },
  emergencyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
