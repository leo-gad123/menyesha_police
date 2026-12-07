import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon, IconButton, SegmentedButtons, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { AppText } from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { LocationPicker } from '@/components/LocationPicker';
import { OfflineBanner } from '@/components/OfflineBanner';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import {
  getCategoryLabel,
  INCIDENT_CATEGORIES,
} from '@/constants/categories';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_EVIDENCE_ITEMS,
  MAX_EVIDENCE_VIDEO_SECONDS,
  MIN_DESCRIPTION_LENGTH,
} from '@/constants/config';
import { colors, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useNetwork } from '@/context/NetworkContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { buildPhotoFromUri, isVideoMimeType, persistEvidencePhoto, removePersistedPhoto } from '@/services/imageService';
import { offlineQueue } from '@/services/offlineQueue';
import { reportService } from '@/services/reportService';
import { getJson, removeKey, setJson, storageKeys } from '@/services/storage';
import type {
  CreateReportInput,
  IncidentCategory,
  IncidentTiming,
  ReportDraft,
  ReportPhoto,
} from '@/types';
import type { ResolvedLocation } from '@/services/locationService';
import { AppError, getErrorMessage } from '@/utils/errors';
import { createLocalId } from '@/utils/id';
import { getLocationDescription, getPriorityForIncident } from '@/utils/report';
import { isValidDescription } from '@/utils/validation';

function formatDuration(durationSeconds: number): string {
  const totalSeconds = Number.isFinite(durationSeconds)
    ? Math.max(0, Math.floor(durationSeconds))
    : 0;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const paddedMinutes = String(minutes).padStart(2, '0');
  const paddedSeconds = String(seconds).padStart(2, '0');

  return hours > 0
    ? `${hours}:${paddedMinutes}:${paddedSeconds}`
    : `${minutes}:${paddedSeconds}`;
}

export default function ReportScreen() {
  const { user } = useAuth();
  const { t, language } = useSettings();
  const { isOnline } = useNetwork();
  const { showToast } = useToast();
  const [category, setCategory] = useState<IncidentCategory | null>(null);
  const [timing, setTiming] = useState<IncidentTiming>('now');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<ReportPhoto[]>([]);
  const [location, setLocation] = useState<ResolvedLocation | null>(null);
  const [errors, setErrors] = useState<{ category?: string; description?: string; location?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [availableCategories, setAvailableCategories] = useState<IncidentCategory[] | null>(null);
  const [categoriesError, setCategoriesError] = useState('');

  useEffect(() => {
    let active = true;
    if (!isOnline) return () => { active = false; };
    void reportService.activeCategories()
      .then((categories) => {
        if (active) {
          setAvailableCategories(categories);
          setCategoriesError('');
        }
      })
      .catch((error: unknown) => {
        if (active) setCategoriesError(getErrorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const categoryKeys = isOnline
    ? availableCategories ?? []
    : INCIDENT_CATEGORIES.map((item) => item.key);
  const categoriesLoading = isOnline && availableCategories === null && !categoriesError;

  useEffect(() => {
    let active = true;
    getJson<ReportDraft>(storageKeys.draftReport).then((draft) => {
      if (!active || !draft?.input) {
        setHydrated(true);
        return;
      }
      const input = draft.input;
      setCategory(input.category ?? null);
      setTiming(input.timing ?? 'now');
      setDescription(input.description ?? '');
      setPhotos(input.photos ?? []);
      if (typeof input.latitude === 'number' && typeof input.longitude === 'number') {
        setLocation({
          latitude: input.latitude,
          longitude: input.longitude,
          label: input.locationLabel,
          district: input.district,
          sector: input.sector,
        });
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const timer = setTimeout(() => {
      const draft: ReportDraft = {
        input: {
          category: category ?? undefined,
          timing,
          description,
          latitude: location?.latitude,
          longitude: location?.longitude,
          locationLabel: location?.label,
          district: location?.district,
          sector: location?.sector,
          photos,
        },
        updatedAt: new Date().toISOString(),
      };
      void setJson(storageKeys.draftReport, draft);
    }, 500);
    return () => clearTimeout(timer);
  }, [category, description, hydrated, location, photos, timing]);

  const priority = category ? getPriorityForIncident(category, timing) : 'minor';

  const addAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    const remaining = MAX_EVIDENCE_ITEMS - photos.length;
    if (remaining <= 0) {
      showToast(t('maxPhotos'));
      return;
    }
    let rejectedForLength = false;
    const accepted: ReportPhoto[] = [];
    for (const asset of assets) {
      if (accepted.length >= remaining) {
        break;
      }
      const mediaType =
        asset.type === 'video' || isVideoMimeType(asset.mimeType) ? 'video' : 'photo';
      const durationSeconds =
        mediaType === 'video' && typeof asset.duration === 'number' && asset.duration > 0
          ? Math.round(asset.duration / 100) / 10
          : undefined;
      if (
        mediaType === 'video' &&
        durationSeconds !== undefined &&
        durationSeconds > MAX_EVIDENCE_VIDEO_SECONDS
      ) {
        rejectedForLength = true;
        continue;
      }
      accepted.push(
        await persistEvidencePhoto(
          buildPhotoFromUri(asset.uri, {
            width: asset.width,
            height: asset.height,
            mimeType: asset.mimeType,
            fileName: asset.fileName ?? undefined,
            mediaType,
            durationSeconds,
          }),
        ),
      );
    }
    if (rejectedForLength) {
      showToast(t('videoTooLong'), 'error');
    }
    if (accepted.length > 0) {
      setPhotos((current) => [...current, ...accepted].slice(0, MAX_EVIDENCE_ITEMS));
    }
  };

  const pickFromCamera = async () => {
    if (photos.length >= MAX_EVIDENCE_ITEMS) {
      showToast(t('maxPhotos'));
      return;
    }
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showToast(t('cameraPermissionDenied'), 'error');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.72,
      allowsEditing: false,
    });
    if (result.canceled || !result.assets[0]) {
      return;
    }
    await addAssets(result.assets.slice(0, 1));
  };

  const recordVideo = async () => {
    if (photos.length >= MAX_EVIDENCE_ITEMS) {
      showToast(t('maxPhotos'));
      return;
    }
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showToast(t('cameraPermissionDenied'), 'error');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: MAX_EVIDENCE_VIDEO_SECONDS,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      cameraType: ImagePicker.CameraType.back,
    });
    if (result.canceled || !result.assets[0]) {
      return;
    }
    await addAssets(result.assets.slice(0, 1));
  };

  const pickFromGallery = async () => {
    if (photos.length >= MAX_EVIDENCE_ITEMS) {
      showToast(t('maxPhotos'));
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast(t('galleryPermissionDenied'), 'error');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_EVIDENCE_ITEMS - photos.length,
      quality: 0.72,
    });
    if (result.canceled) {
      return;
    }
    await addAssets(result.assets);
  };

  const removePhoto = (photo: ReportPhoto) => {
    setPhotos((current) => current.filter((item) => item.id !== photo.id));
    void removePersistedPhoto(photo);
  };

  const resetForm = useCallback(() => {
    setCategory(null);
    setTiming('now');
    setDescription('');
    setPhotos([]);
    setLocation(null);
    setErrors({});
  }, []);

  const validate = () => {
    const next: typeof errors = {};
    if (!category) {
      next.category = t('requiredCategory');
    }
    if (!isValidDescription(description)) {
      next.description = t('requiredDescription');
    }
    if (!location) {
      next.location = t('requiredLocation');
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const queueForLater = async (input: CreateReportInput) => {
    if (!user) {
      return;
    }
    const localId = createLocalId('pending');
    await offlineQueue.enqueue({
      localId,
      userId: user.id,
      createdAt: new Date().toISOString(),
      input,
      attempts: 0,
    });
    await removeKey(storageKeys.draftReport);
    resetForm();
    showToast(t('queuedSuccess'), 'success');
    router.push({
      pathname: '/report/success',
      params: { queued: '1', localId },
    });
  };

  const submit = async () => {
    if (!category || !location || !user) {
      return;
    }
    const input: CreateReportInput = {
      category,
      timing,
      description: description.trim(),
      latitude: location.latitude,
      longitude: location.longitude,
      locationLabel: location.label,
      district: location.district ?? user.district,
      sector: location.sector ?? user.sector,
      photos,
    };

    if (!isOnline) {
      await queueForLater(input);
      return;
    }

    setSubmitting(true);
    try {
      const report = await reportService.create(input);
      await removeKey(storageKeys.draftReport);
      resetForm();
      router.push({
        pathname: '/report/success',
        params: { id: report.id, reference: report.reference },
      });
    } catch (caught) {
      const normalized = caught instanceof AppError ? caught : null;
      if (normalized?.code === 'NETWORK' || normalized?.code === 'TIMEOUT') {
        await queueForLater(input);
      } else {
        showToast(getErrorMessage(caught, t('submissionFailed')), 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = () => {
    if (!validate() || !category || !location) {
      return;
    }
    const summary = [
      `${t('reportType')}: ${getCategoryLabel(category, language)}`,
      `${t('timing')}: ${timing === 'now' ? t('happeningNow') : t('happenedPreviously')}`,
      `${t('location')}: ${getLocationDescription({ locationLabel: location.label, sector: location.sector, district: location.district })}`,
      `${t('evidence')}: ${photos.length} ${t('photosAttached')}`,
    ].join('\n');

    Alert.alert(t('confirmSubmit'), summary, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('submitReport'), onPress: () => void submit() },
    ]);
  };

  return (
    <Screen contentContainerStyle={styles.content}>
      <ScreenHeader
        title={t('reportIncident')}
        subtitle={t('reportGuidelinesBody')}
        rightIcon="shield-alert-outline"
        onRightPress={() => router.push('/emergency')}
        rightAccessibilityLabel={t('emergency')}
      />
      <OfflineBanner />

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <AppText variant="h3">{t('incidentCategory')}</AppText>
          <AppText variant="small">Required</AppText>
        </View>
        {errors.category ? (
          <AppText variant="small" color={colors.danger}>
            {errors.category}
          </AppText>
        ) : null}
        {categoriesLoading ? <AppText variant="small">{t('loading')}</AppText> : null}
        {categoriesError ? (
          <AppText variant="small" color={colors.danger}>
            {t('categoriesUnavailable')}: {categoriesError}
          </AppText>
        ) : null}
        <View style={styles.categoryGrid}>
          {INCIDENT_CATEGORIES.filter((item) => categoryKeys.includes(item.key)).map((item) => {
            const selected = item.key === category;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setCategory(item.key);
                  setErrors((current) => ({ ...current, category: undefined }));
                }}
                style={[
                  styles.categoryCard,
                  selected ? { borderColor: item.color, backgroundColor: item.softColor } : null,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <View style={[styles.categoryIcon, { backgroundColor: item.softColor }]}>
                  <Icon source={item.icon} size={22} color={item.color} />
                </View>
                <AppText
                  variant="small"
                  color={selected ? item.color : colors.text}
                  style={styles.categoryLabel}
                  numberOfLines={2}
                >
                  {getCategoryLabel(item.key, language)}
                </AppText>
                {selected ? (
                  <View style={[styles.selectedDot, { backgroundColor: item.color }]}>
                    <Icon source="check" size={10} color={colors.white} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="h3" style={styles.sectionTitle}>
          {t('timing')}
        </AppText>
        <SegmentedButtons
          value={timing}
          onValueChange={(value) => setTiming(value as IncidentTiming)}
          buttons={[
            { value: 'now', label: t('happeningNow'), icon: 'alert-circle-outline' },
            { value: 'previously', label: t('happenedPreviously'), icon: 'clock-outline' },
          ]}
        />
        <View style={styles.priorityRow}>
          <Icon source="flag-outline" size={15} color={colors.textMuted} />
          <AppText variant="small">
            {t('priority')}: <AppText variant="small" color={colors.primary}>{priority.toUpperCase()}</AppText>
          </AppText>
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="h3" style={styles.sectionTitle}>
          {t('description')}
        </AppText>
        <TextInput
          mode="outlined"
          multiline
          numberOfLines={6}
          value={description}
          onChangeText={(value) => {
            setDescription(value.slice(0, MAX_DESCRIPTION_LENGTH));
            if (errors.description) {
              setErrors((current) => ({ ...current, description: undefined }));
            }
          }}
          placeholder={t('descriptionPlaceholder')}
          error={Boolean(errors.description)}
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          style={styles.description}
          contentStyle={styles.descriptionContent}
          theme={{ roundness: radius.md, colors: { background: colors.surface } }}
        />
        <View style={styles.descriptionMeta}>
          <AppText variant="small" color={errors.description ? colors.danger : colors.textMuted}>
            {errors.description ?? `Minimum ${MIN_DESCRIPTION_LENGTH} characters`}
          </AppText>
          <AppText variant="small">
            {description.length}/{MAX_DESCRIPTION_LENGTH}
          </AppText>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <AppText variant="h3">{t('evidence')}</AppText>
          <AppText variant="small">
            {photos.length}/{MAX_EVIDENCE_ITEMS}
          </AppText>
        </View>
        <View style={styles.photoGrid}>
          {photos.map((photo) => (
            <View key={photo.id} style={styles.photoWrap}>
              {photo.mediaType === 'video' ? (
                <View style={styles.videoTile}>
                  <Icon source="play-circle" size={30} color={colors.white} />
                  {photo.durationSeconds ? (
                    <AppText variant="caption" color={colors.white}>
                      {formatDuration(photo.durationSeconds)}
                    </AppText>
                  ) : null}
                </View>
              ) : (
                <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
              )}
              <IconButton
                icon="close"
                size={14}
                iconColor={colors.white}
                style={styles.removePhoto}
                onPress={() => removePhoto(photo)}
                accessibilityLabel={t('removeEvidence')}
              />
            </View>
          ))}
          {photos.length < MAX_EVIDENCE_ITEMS ? (
            <Pressable style={styles.addPhoto} onPress={() => void pickFromCamera()}>
              <Icon source="camera-plus-outline" size={26} color={colors.primary} />
              <AppText variant="caption" color={colors.primary}>
                {t('takePhoto')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.photoActions}>
          <AppButton mode="outlined" compact onPress={() => void pickFromCamera()} icon="camera-outline">
            {t('takePhoto')}
          </AppButton>
          <AppButton mode="outlined" compact onPress={() => void recordVideo()} icon="video-outline">
            {t('recordVideo')}
          </AppButton>
          <AppButton mode="outlined" compact onPress={() => void pickFromGallery()} icon="image-multiple-outline">
            {t('gallery')}
          </AppButton>
        </View>
        <AppText variant="small">{t('textOnlyAllowed')}</AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="h3" style={styles.sectionTitle}>
          {t('location')}
        </AppText>
        <LocationPicker
          value={location}
          onChange={(next) => {
            setLocation(next);
            if (errors.location) {
              setErrors((current) => ({ ...current, location: undefined }));
            }
          }}
          errorText={errors.location}
        />
      </View>

      <View style={styles.privacyNote}>
        <Icon source="shield-lock-outline" size={20} color={colors.primary} />
        <AppText variant="small" style={styles.privacyText}>
          {t('privacyNote')}
        </AppText>
      </View>

      <AppButton
        onPress={handleReview}
        loading={submitting}
        icon="send-check-outline"
        style={styles.submit}
      >
        {t('submitReport')}
      </AppButton>
      <AppText variant="caption" align="center" style={styles.creditNote}>
        {t('creditPolicyNote')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.huge,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionTitle: {
    marginBottom: 0,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryCard: {
    width: '31.5%',
    minHeight: 104,
    borderRadius: radius.md,
    borderWidth: 1.4,
    borderColor: colors.border,
    padding: spacing.sm,
    gap: 6,
    position: 'relative',
  },
  categoryIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontWeight: '600',
    lineHeight: 16,
  },
  selectedDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  description: {
    backgroundColor: colors.surface,
  },
  descriptionContent: {
    minHeight: 128,
    textAlignVertical: 'top',
  },
  descriptionMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photoWrap: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
    overflow: 'hidden',
    position: 'relative',
  },
  videoTile: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.textMuted,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  removePhoto: {
    position: 'absolute',
    top: -6,
    right: -6,
    margin: 0,
    backgroundColor: 'rgba(16,29,58,0.72)',
  },
  addPhoto: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
    borderWidth: 1.4,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: colors.infoSoft,
  },
  photoActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  privacyText: {
    flex: 1,
  },
  submit: {
    marginTop: spacing.xs,
  },
  creditNote: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
});
