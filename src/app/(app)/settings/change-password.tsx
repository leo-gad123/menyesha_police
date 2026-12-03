import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PasswordField } from '@/components/TextField';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';
import { isValidPassword } from '@/utils/validation';

export default function ChangePasswordScreen() {
  const { changePassword } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (!current) {
      setError(t('requiredField'));
      return;
    }
    if (!isValidPassword(next)) {
      setError(t('weakPassword'));
      return;
    }
    if (next !== confirm) {
      setError(t('passwordMismatch'));
      return;
    }
    setLoading(true);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      showToast(t('passwordChanged'), 'success');
      router.back();
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('changePassword')} showBack />
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <Icon source="lock-reset" size={32} color={colors.primary} />
        </View>
        {error ? (
          <View style={styles.errorBox}>
            <Icon source="alert-circle-outline" size={17} color={colors.danger} />
            <AppText variant="small" color={colors.danger} style={styles.errorText}>
              {error}
            </AppText>
          </View>
        ) : null}
        <PasswordField
          label={t('password')}
          value={current}
          onChangeText={setCurrent}
          left={<TextInput.Icon icon="lock-outline" />}
        />
        <PasswordField
          label={t('confirmPassword')}
          value={next}
          onChangeText={setNext}
          helperText={t('passwordHint')}
          left={<TextInput.Icon icon="lock-plus-outline" />}
        />
        <PasswordField
          label={t('confirmPassword')}
          value={confirm}
          onChangeText={setConfirm}
          left={<TextInput.Icon icon="lock-check-outline" />}
        />
        <AppButton onPress={() => void submit()} loading={loading} icon="content-save-check-outline">
          {t('save')}
        </AppButton>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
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
});
