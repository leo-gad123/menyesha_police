import * as Crypto from 'expo-crypto';
import { File as ExpoFile } from 'expo-file-system';
import { Platform } from 'react-native';

import { getEvidenceExtension, getEvidenceExtensionForMimeType, getEvidenceMimeType, normalizeEvidenceMimeType } from './imageService';
import { getSupabaseClient } from './supabase';

export async function uploadAvatar(uri: string, userId: string): Promise<string> {
  // Local/unchanged URI (already a public URL) - keep as-is.
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    // If it's already in our avatars bucket public URL, skip re-upload.
    if (uri.includes('/storage/v1/object/public/avatars/')) return uri;
  }

  let fileBody: Blob | ArrayBuffer;
  let fileMimeType: string | undefined;
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Could not read profile photo.');
    const blob = await response.blob();
    fileBody = blob;
    fileMimeType = blob.type;
  } else {
    const localFile = new ExpoFile(uri);
    if (!localFile.exists || localFile.size === 0) {
      throw new Error('Could not read profile photo.');
    }
    fileBody = await localFile.arrayBuffer();
    fileMimeType = localFile.type;
  }

  const mimeType =
    normalizeEvidenceMimeType(fileMimeType) ??
    getEvidenceMimeType(uri) ??
    'image/jpeg';
  const extension =
    getEvidenceExtensionForMimeType(mimeType) ??
    getEvidenceExtension(uri) ??
    'jpg';
  const storagePath = `${userId}/avatar-${Date.now()}-${Crypto.randomUUID().slice(0, 8)}.${extension}`;

  const client = getSupabaseClient();
  const { error } = await client.storage
    .from('avatars')
    .upload(storagePath, fileBody, { contentType: mimeType, upsert: true });
  if (error) throw error;

  const { data } = client.storage.from('avatars').getPublicUrl(storagePath);
  return data.publicUrl;
}
