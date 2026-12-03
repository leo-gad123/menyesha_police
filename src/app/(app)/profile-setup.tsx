import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AppButton } from '@/components/Buttons';
import { MockModeBanner } from '@/components/MockModeBanner';
import { Screen } from '@/components/Screen';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { colors, radius, spacing } from '@/constants/theme';
import { getDistrictsForProvince, getSectorsForDistrict, PROVINCES } from '@/constants/rwanda';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { persistEvidencePhoto } from '@/services/imageService';
import { buildPhotoFromUri } from '@/services/imageService';
import { getErrorMessage } from '@/utils/errors';
import { isValidEmail, isValidFullName } from '@/utils/validation';

export default function ProfileSetupScreen() {
  const { user, completeProfile, logout } = useAuth();
  const { t } = useSettings();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [province, setProvince] = useState<string | null>(user?.province ?? null);
  const [district, setDistrict] = useState<string | null>(user?.district ?? null);
  const [sector, setSector] = useState<string | null>(user?.sector ?? null);
  const [avatarUri, setAvatarUri] = useState<string | null>(user?.avatarUri ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const districts = useMemo(() => (province ? getDistrictsForProvince(province) : []), [province]);
  const sectors = useMemo(() => (district ? getSectorsForDistrict(district) : []), [district]);

  const pickAvatar = async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(t('galleryPermissionDenied'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) {
      return;
    }
    const asset = result.assets[0];
    const photo = buildPhotoFromUri(asset.uri, {
      width: asset.width,
      height: asset.height,
      mimeType: asset.mimeType,
      fileName: asset.fileName ?? undefined,
    });
    const persisted = await persistEvidencePhoto(photo);
    setAvatarUri(persisted.uri);
  };

  const handleSave = async () => {
    setError(null);
    if (!isValidFullName(fullName)) {
      setError(t('requiredField'));
      return;
    }
    if (!isValidEmail(email)) {
      setError(t('invalidEmail'));
      return;
    }
    if (!province || !district || !sector) {
      setError(t('requiredLocation'));
      return;
    }
    setLoading(true);
    try {
      await completeProfile({
        fullName: fullName.trim(),
        email: email.trim() || null,
        province,
        district,
        sector,
        avatarUri,
        language: user?.language ?? 'en',
      });
      showToast(t('editProfileSaved'), 'success');
      router.replace('/home');
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <View>
          <AppText variant="caption" color={colors.secondary} style={styles.eyebrow}>
            {user?.phoneVerified ? t('verifiedAccount') : t('unverifiedAccount')}
          </AppText>
          <AppText variant="h2">{t('profileSetup')}</AppText>
        </View>
        <AppText
          variant="small"
          color={colors.danger}
          onPress={() => void logout()}
          style={styles.logout}
        >
          {t('logout')}
        </AppText>
      </View>

      <MockModeBanner />

      <View style={styles.avatarSection}>
        <Pressable onPress={() => void pickAvatar()} accessibilityRole="button">
          <Avatar uri={avatarUri} name={fullName || user?.fullName || 'Citizen'} size={96} />
          <View style={styles.cameraBadge}>
            <Icon source="camera" size={17} color={colors.white} />
          </View>
        </Pressable>
        <View style={styles.avatarCopy}>
          <AppText variant="bodyStrong">{t('profileSetupBody')}</AppText>
          <AppButton mode="text" compact onPress={() => void pickAvatar()} icon="image-plus">
            {t('gallery')}
          </AppButton>
        </View>
      </View>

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
          label={t('fullName')}
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          left={<TextInput.Icon icon="account-outline" />}
          required
        />
        <TextField
          label={t('phoneLabel')}
          value={user?.phone ?? ''}
          editable={false}
          left={<TextInput.Icon icon="phone-outline" />}
        />
        <TextField
          label={t('emailOptional')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          left={<TextInput.Icon icon="email-outline" />}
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

      <AppButton onPress={() => void handleSave()} loading={loading} icon="check-decagram-outline" style={styles.cta}>
        {t('continue')}
      </AppButton>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.huge,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  eyebrow: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '800',
  },
  logout: {
    paddingTop: 4,
    fontWeight: '700',
  },
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  form: {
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
  cta: {
    marginTop: spacing.xl,
  },
});
