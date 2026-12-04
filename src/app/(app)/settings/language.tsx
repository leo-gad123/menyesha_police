import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SelectField } from '@/components/SelectField';
import { colors, spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { getErrorMessage } from '@/utils/errors';
import type { Language } from '@/types';

const languageOptions: { label: string; value: Language }[] = [
  { label: 'English', value: 'en' },
  { label: 'Kinyarwanda', value: 'rw' },
  { label: 'Kiswahili', value: 'sw' },
];

export default function LanguageSettingsScreen() {
  const { t, language, setLanguage } = useSettings();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const changeLanguage = async (value: Language) => {
    setSaving(true);
    setError('');
    try {
      await setLanguage(value);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('language')} showBack />
      <SelectField
        label={t('language')}
        value={language}
        options={languageOptions}
        onChange={(value) => void changeLanguage(value)}
        disabled={saving}
      />
      {error ? (
        <AppText variant="small" color={colors.danger} style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <AppText variant="caption" style={styles.note}>
        {t('languagePreferenceNote')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: {
    marginTop: spacing.sm,
  },
  note: {
    color: colors.textMuted,
    marginTop: spacing.md,
  },
});
