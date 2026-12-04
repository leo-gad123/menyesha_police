import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Checkbox, Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SelectField } from '@/components/SelectField';
import { PasswordField, TextField } from '@/components/TextField';
import { colors, radius, spacing } from '@/constants/theme';
import {
  DISTRICT_SECTORS,
  getDistrictsForProvince,
  getSectorsForDistrict,
  PROVINCES,
} from '@/constants/rwanda';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { getErrorMessage } from '@/utils/errors';
import {
  isValidEmail,
  isValidFullName,
  isValidPassword,
  isValidRwandanPhone,
} from '@/utils/validation';

interface FieldErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  province?: string;
  district?: string;
  sector?: string;
  terms?: string;
}

export default function RegisterScreen() {
  const { register } = useAuth();
  const { t } = useSettings();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [province, setProvince] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [sector, setSector] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const districts = useMemo(() => (province ? getDistrictsForProvince(province) : []), [province]);
  const sectors = useMemo(() => (district ? getSectorsForDistrict(district) : []), [district]);

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!fullName.trim() || !isValidFullName(fullName)) {
      next.fullName = t('requiredField');
    }
    if (phone.trim() && !isValidRwandanPhone(phone)) {
      next.phone = t('invalidPhone');
    }
    if (!email.trim() || !isValidEmail(email)) {
      next.email = t('invalidEmail');
    }
    if (!isValidPassword(password)) {
      next.password = t('weakPassword');
    }
    if (password !== confirmPassword) {
      next.confirmPassword = t('passwordMismatch');
    }
    if (!province) {
      next.province = t('requiredField');
    }
    if (!district) {
      next.district = t('requiredField');
    }
    if (!sector) {
      next.sector = t('requiredField');
    }
    if (!terms) {
      next.terms = t('termsAgree');
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setFormError(null);
    if (!validate()) {
      return;
    }
    setLoading(true);
    try {
      const challenge = await register({
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        email: email.trim(),
        password,
        province: province as string,
        district: district as string,
        sector: sector as string,
      });
      router.push({
        pathname: '/verify-email',
        params: {
          email: challenge.email,
        },
      });
    } catch (caught) {
      setFormError(getErrorMessage(caught, t('registerError')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content}>
      <ScreenHeader title={t('registerTitle')} subtitle={t('registerSubtitle')} showBack />
      {formError ? (
        <View style={styles.errorBox}>
          <Icon source="alert-circle-outline" size={18} color={colors.danger} />
          <AppText variant="small" color={colors.danger} style={styles.errorText}>
            {formError}
          </AppText>
        </View>
      ) : null}

      <View style={styles.form}>
        <AppText variant="caption" style={styles.sectionLabel}>
          {t('profileInformation')}
        </AppText>
        <TextField
          label={t('fullName')}
          value={fullName}
          onChangeText={setFullName}
          errorText={errors.fullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          left={<TextInput.Icon icon="account-outline" />}
          required
        />
        <TextField
          label={t('phoneOptional')}
          value={phone}
          onChangeText={setPhone}
          helperText={t('phoneOptionalHint')}
          errorText={errors.phone}
          placeholder="07XX XXX XXX"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          left={<TextInput.Icon icon="phone-outline" />}
        />
        <TextField
          label={t('emailAddress')}
          value={email}
          onChangeText={setEmail}
          errorText={errors.email}
          helperText={t('emailOtpHint')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          left={<TextInput.Icon icon="email-outline" />}
          required
        />
        <PasswordField
          label={t('password')}
          value={password}
          onChangeText={setPassword}
          errorText={errors.password}
          helperText={t('passwordHint')}
          left={<TextInput.Icon icon="lock-outline" />}
          required
        />
        <PasswordField
          label={t('confirmPassword')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          errorText={errors.confirmPassword}
          left={<TextInput.Icon icon="lock-check-outline" />}
          required
        />

        <AppText variant="caption" style={[styles.sectionLabel, styles.locationLabel]}>
          {t('location')}
        </AppText>
        <SelectField
          label={t('province')}
          value={province}
          options={PROVINCES.map((item) => ({ label: item, value: item }))}
          onChange={(value) => {
            setProvince(value);
            setDistrict(null);
            setSector(null);
          }}
          errorText={errors.province}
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
          errorText={errors.district}
          leftIcon={<TextInput.Icon icon="map-marker-outline" />}
        />
        <SelectField
          label={t('sector')}
          value={sector}
          options={sectors.map((item) => ({ label: item, value: item }))}
          onChange={setSector}
          disabled={!district}
          searchable={(DISTRICT_SECTORS[district ?? ''] ?? []).length > 8}
          errorText={errors.sector}
          leftIcon={<TextInput.Icon icon="home-map-marker" />}
        />

        <Pressable
          style={styles.termsRow}
          onPress={() => setTerms((current) => !current)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: terms }}
        >
          <Checkbox.Android
            status={terms ? 'checked' : 'unchecked'}
            onPress={() => setTerms((current) => !current)}
            color={colors.primary}
          />
          <AppText variant="small" style={styles.termsText}>
            {t('termsAgree')}
          </AppText>
        </Pressable>
        {errors.terms ? (
          <AppText variant="small" color={colors.danger}>
            {errors.terms}
          </AppText>
        ) : null}

        <AppButton onPress={() => void handleSubmit()} loading={loading} icon="account-plus-outline">
          {t('createAccount')}
        </AppButton>
      </View>

      <View style={styles.footer}>
        <AppText variant="small" align="center">
          {t('haveAccount')}{' '}
          <AppText variant="small" color={colors.secondary} onPress={() => router.back()} style={styles.link}>
            {t('signIn')}
          </AppText>
        </AppText>
        <Pressable
          onPress={() =>
            Alert.alert(t('termsConditions'), t('termsBody'), [{ text: t('ok') }])
          }
        >
          <AppText variant="caption" align="center" style={styles.legalLink}>
            {t('termsConditions')} · {t('privacySettings')}
          </AppText>
        </Pressable>
      </View>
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
  form: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  sectionLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  locationLabel: {
    marginTop: spacing.lg,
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
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    marginLeft: -8,
  },
  termsText: {
    flex: 1,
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
  legalLink: {
    textDecorationLine: 'underline',
  },
});
