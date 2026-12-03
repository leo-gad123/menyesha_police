import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import type { ReportPhoto } from '@/types';

import { createLocalId } from '@/utils/id';

const EVIDENCE_DIRECTORY = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}menyesha-evidence/`
  : null;

async function ensureEvidenceDirectory(): Promise<void> {
  if (!EVIDENCE_DIRECTORY) {
    return;
  }
  const info = await FileSystem.getInfoAsync(EVIDENCE_DIRECTORY);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(EVIDENCE_DIRECTORY, { intermediates: true });
  }
}

function getExtension(uri: string): string {
  const cleanUri = uri.split('?')[0] ?? uri;
  const extension = cleanUri.split('.').pop()?.toLowerCase();
  if (extension && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(extension)) {
    return extension === 'jpeg' ? 'jpg' : extension;
  }
  return 'jpg';
}

export function buildPhotoFromUri(uri: string, extra?: Partial<ReportPhoto>): ReportPhoto {
  return {
    id: createLocalId('photo'),
    uri,
    mimeType: extra?.mimeType ?? `image/${getExtension(uri)}`,
    width: extra?.width,
    height: extra?.height,
    fileName: extra?.fileName ?? `evidence-${Date.now()}.${getExtension(uri)}`,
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
    const destination = `${EVIDENCE_DIRECTORY}${photo.id}.${getExtension(photo.uri)}`;
    const sourceInfo = await FileSystem.getInfoAsync(photo.uri);
    if (!sourceInfo.exists) {
      return photo;
    }
    await FileSystem.copyAsync({ from: photo.uri, to: destination });
    return {
      ...photo,
      uri: destination,
      fileName: photo.fileName ?? `evidence-${Date.now()}.${getExtension(destination)}`,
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
