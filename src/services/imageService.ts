import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import type { ReportPhoto } from '@/types';

import { createLocalId } from '@/utils/id';

const EVIDENCE_DIRECTORY = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}menyesha-evidence/`
  : null;

const EVIDENCE_MIME_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  gif: 'image/gif',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
  '3g2': 'video/3gpp2',
};

async function ensureEvidenceDirectory(): Promise<void> {
  if (!EVIDENCE_DIRECTORY) {
    return;
  }
  const info = await FileSystem.getInfoAsync(EVIDENCE_DIRECTORY);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(EVIDENCE_DIRECTORY, { intermediates: true });
  }
}

export function getEvidenceExtension(value: string): string | undefined {
  const cleanValue = value.split('?')[0] ?? value;
  const extension = cleanValue.split('.').pop()?.toLowerCase();
  return extension && Object.hasOwn(EVIDENCE_MIME_TYPES, extension)
    ? extension === 'jpeg'
      ? 'jpg'
      : extension
    : undefined;
}

export function getEvidenceMimeType(value: string): string | undefined {
  const extension = getEvidenceExtension(value);
  return extension ? EVIDENCE_MIME_TYPES[extension] : undefined;
}

export function normalizeEvidenceMimeType(mimeType?: string | null): string | undefined {
  const normalized = mimeType?.split(';')[0]?.trim().toLowerCase();
  if (normalized === 'image/jpg') {
    return 'image/jpeg';
  }
  return normalized && Object.values(EVIDENCE_MIME_TYPES).includes(normalized)
    ? normalized
    : undefined;
}

export function getEvidenceExtensionForMimeType(mimeType: string): string | undefined {
  const normalized = normalizeEvidenceMimeType(mimeType);
  if (!normalized) {
    return undefined;
  }
  return Object.entries(EVIDENCE_MIME_TYPES).find(
    ([extension, value]) => value === normalized && extension !== 'jpeg' && extension !== 'tiff',
  )?.[0];
}

export function isVideoMimeType(mimeType?: string | null): boolean {
  return normalizeEvidenceMimeType(mimeType)?.startsWith('video/') === true;
}

function getExtension(value: string, mimeType?: string): string {
  return getEvidenceExtension(value) ?? getEvidenceExtensionForMimeType(mimeType ?? '') ?? 'jpg';
}

export function buildPhotoFromUri(uri: string, extra?: Partial<ReportPhoto>): ReportPhoto {
  const mimeType =
    normalizeEvidenceMimeType(extra?.mimeType) ?? getEvidenceMimeType(extra?.fileName ?? uri);
  const mediaType = extra?.mediaType ?? (isVideoMimeType(mimeType) ? 'video' : 'photo');
  return {
    id: createLocalId('media'),
    uri,
    mimeType,
    width: extra?.width,
    height: extra?.height,
    fileName: extra?.fileName ?? `evidence-${Date.now()}.${getExtension(uri, mimeType)}`,
    mediaType,
    durationSeconds: mediaType === 'video' ? extra?.durationSeconds : undefined,
  };
}

export async function persistEvidencePhoto(photo: ReportPhoto): Promise<ReportPhoto> {
  if (Platform.OS === 'web' || !EVIDENCE_DIRECTORY) {
    return photo;
  }
  if (photo.uri.startsWith('http://') || photo.uri.startsWith('https://') || photo.uri.startsWith('data:')) {
    return photo;
  }

  try {
    await ensureEvidenceDirectory();
    const destination = `${EVIDENCE_DIRECTORY}${photo.id}.${getExtension(photo.uri, photo.mimeType)}`;
    const sourceInfo = await FileSystem.getInfoAsync(photo.uri);
    if (!sourceInfo.exists) {
      return photo;
    }
    await FileSystem.copyAsync({ from: photo.uri, to: destination });
    return {
      ...photo,
      uri: destination,
      fileName: photo.fileName ?? `evidence-${Date.now()}.${getExtension(destination, photo.mimeType)}`,
    };
  } catch {
    return photo;
  }
}

export async function persistEvidencePhotos(photos: ReportPhoto[]): Promise<ReportPhoto[]> {
  return Promise.all(photos.map((photo) => persistEvidencePhoto(photo)));
}

export async function removePersistedPhoto(photo: ReportPhoto): Promise<void> {
  if (
    Platform.OS === 'web' ||
    !EVIDENCE_DIRECTORY ||
    !photo.uri.startsWith(EVIDENCE_DIRECTORY)
  ) {
    return;
  }
  try {
    await FileSystem.deleteAsync(photo.uri, { idempotent: true });
  } catch {
    // Removing a cached file is best-effort only.
  }
}

export async function clearPersistedEvidence(): Promise<void> {
  if (!EVIDENCE_DIRECTORY) {
    return;
  }
  try {
    const info = await FileSystem.getInfoAsync(EVIDENCE_DIRECTORY);
    if (info.exists) {
      await FileSystem.deleteAsync(EVIDENCE_DIRECTORY, { idempotent: true });
    }
  } catch {
    // No-op.
  }
}
