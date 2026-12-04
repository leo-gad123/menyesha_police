import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { colors, radius, spacing } from '@/constants/theme';
import { getDistrictsForProvince, getSectorsForDistrict, PROVINCES } from '@/constants/rwanda';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/utils/errors';
import { isValidFullName } from '@/utils/validation';

export default function EditProfileScreen() {
  const { user, updateProfile } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [province, setProvince] = useState<string | null>(user?.province ?? null);
  const [district, setDistrict] = useState<string | null>(user?.district ?? null);
  const [sector, setSector] = useState<string | null>(user?.sector ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const districts = useMemo(
    () => (province ? getDistrictsForProvince(province) : []),
    [province],
  );
  const sectors = useMemo(
    () => (district ? getSectorsForDistrict(district) : []),
    [district],
  );

  const handleSave = async () => {
    setError(null);
    if (!isValidFullName(fullName)) {
      setError(t('requiredField'));
      return;
    }
    if (!province || !district || !sector) {
      setError(t('requiredField'));
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        province,
        district,
        sector,
      });
      showToast(t('editProfileSaved'), 'success');
      router.back();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content}>
      <ScreenHeader
        title={t('editProfile')}
        subtitle={t('profileInformation')}
        showBack
      />

      <View style={styles.card}>
        <AppText variant="caption" style={styles.sectionLabel}>
          {t('accountInformation')}
        </AppText>
        {user?.email ? (
          <TextField
            label={t('emailAddress')}
            value={user.email}
            editable={false}
            left={<TextInput.Icon icon="email-outline" />}
          />
        ) : null}
        {user?.phone ? (
          <TextField
            label={t('phoneLabel')}
            value={user.phone}
            editable={false}
            left={<TextInput.Icon icon="phone-outline" />}
          />
        ) : null}
        <AppText variant="small" color={colors.textMuted}>
          {t('profileContactHint')}
        </AppText>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <AppText variant="small" color={colors.danger} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}

      <View style={styles.card}>
        <AppText variant="caption" style={styles.sectionLabel}>
          {t('profileInformation')}
        </AppText>
        <TextField
          label={t('fullName')}
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          left={<TextInput.Icon icon="account-outline" />}
          required
        />
        <SelectField
          label={t('province')}
          value={province}
          options={PROVINCES.map((item) => ({ label: item, value: item }))}
          onChange={(value) => {
            setProvince(value);
            setDistrict(null);
            setSector(null);
          }}
          leftIcon={<TextInput.Icon icon="map-outline" />}
        />
        <SelectField
          label={t('district')}
          value={district}
          options={districts.map((item) => ({ label: item, value: item }))}
          onChange={(value) => {
            setDistrict(value);
            setSector(null);
          }}
          disabled={!province}
          searchable={districts.length > 8}
          leftIcon={<TextInput.Icon icon="map-marker-outline" />}
        />
        <SelectField
          label={t('sector')}
          value={sector}
          options={sectors.map((item) => ({ label: item, value: item }))}
          onChange={setSector}
          disabled={!district}
          searchable={sectors.length > 8}
          leftIcon={<TextInput.Icon icon="home-map-marker" />}
        />
      </View>

      <AppButton
        onPress={() => void handleSave()}
        loading={saving}
        icon="content-save-outline"
        style={styles.saveButton}
      >
        {t('save')}
      </AppButton>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingBottom: spacing.huge,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  sectionLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    flex: 1,
  },
  saveButton: {
    marginTop: spacing.xs,
  },
});
