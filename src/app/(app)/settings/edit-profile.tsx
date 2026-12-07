import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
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
import { buildPhotoFromUri, persistEvidencePhoto } from '@/services/imageService';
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
  const [avatarUri, setAvatarUri] = useState<string | null>(user?.avatarUri ?? null);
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
    if (result.canceled || !result.assets[0]) return;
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
        avatarUri,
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

      <View style={styles.avatarRow}>
        <Pressable onPress={() => void pickAvatar()} accessibilityRole="button" accessibilityLabel={t('changePhoto')}>
          <Avatar uri={avatarUri} name={fullName || user?.fullName || 'Citizen'} size={88} />
          <View style={styles.cameraBadge}>
            <Icon source="camera" size={16} color={colors.white} />
          </View>
        </Pressable>
        <View style={styles.avatarCopy}>
          <AppText variant="bodyStrong">{t('changePhoto')}</AppText>
          <AppText variant="small" color={colors.textMuted}>{t('changePhotoHint')}</AppText>
          <AppButton mode="text" compact onPress={() => void pickAvatar()} icon="image-plus" style={styles.photoBtn}>
            {t('gallery')}
          </AppButton>
        </View>
      </View>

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
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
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
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCopy: { flex: 1, gap: 4 },
  photoBtn: { alignSelf: 'flex-start', marginTop: 2 },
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
