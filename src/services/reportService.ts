import * as Crypto from 'expo-crypto';
import { File as ExpoFile } from 'expo-file-system';
import { Platform } from 'react-native';

import type {
  CreateReportInput,
  DashboardStats,
  IncidentCategory,
  PoliceStation,
  Report,
  ReportPhoto,
  ReportStatus,
  ReportTimelineEvent,
  StationAssignment,
} from '@/types';
import { AppError, normalizeError } from '@/utils/errors';
import { distanceInKm } from '@/utils/geo';

import { MAX_EVIDENCE_VIDEO_SECONDS } from '@/constants/config';

import {
  getEvidenceExtension,
  getEvidenceExtensionForMimeType,
  getEvidenceMimeType,
  isVideoMimeType,
  normalizeEvidenceMimeType,
} from './imageService';
import { getSupabaseClient } from './supabase';

const REPORT_STATUSES: ReportStatus[] = [
  'submitted',
  'received',
  'under_verification',
  'verified',
  'officer_assigned',
  'action_in_progress',
  'resolved',
  'rejected',
];

const INCIDENT_CATEGORIES: IncidentCategory[] = [
  'theft',
  'robbery',
  'road_accident',
  'violence',
  'suspicious_activity',
  'missing_person',
  'public_disturbance',
  'property_damage',
  'other',
];

function isReportStatus(value: string): value is ReportStatus {
  return REPORT_STATUSES.some((status) => status === value);
}

function isIncidentCategory(value: string): value is IncidentCategory {
  return INCIDENT_CATEGORIES.some((category) => category === value);
}

function mapStation(station: {
  id: string;
  name: string;
  district: string;
  sector: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
}): PoliceStation {
  return {
    id: station.id,
    name: station.name,
    district: station.district,
    sector: station.sector,
    address: station.address,
    phone: station.phone,
    latitude: station.latitude,
    longitude: station.longitude,
  };
}

function mapTimeline(row: {
  id: string;
  status: string;
  title: string;
  message: string;
  actor: string;
  created_at: string;
}): ReportTimelineEvent {
  if (!isReportStatus(row.status)) {
    throw new Error(`Unknown report status returned by Supabase: ${row.status}`);
  }
  const actor = row.actor === 'citizen' || row.actor === 'police' ? row.actor : 'system';
  return {
    id: row.id,
    status: row.status,
    title: row.title,
    message: row.message,
    actor,
    at: row.created_at,
  };
}

async function getStation(stationId: string | null): Promise<PoliceStation | null> {
  if (!stationId) {
    return null;
  }
  const { data, error } = await getSupabaseClient()
    .from('stations')
    .select('*')
    .eq('id', stationId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data ? mapStation(data) : null;
}

async function mapReport(row: {
  id: string;
  reference: string;
  citizen_id: string;
  category: string;
  timing: string;
  description: string;
  latitude: number;
  longitude: number;
  location_label: string | null;
  district: string | null;
  sector: string | null;
  priority: string;
  status: string;
  station_id: string | null;
  officer_name: string | null;
  credits_awarded: number | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}): Promise<Report> {
  if (!isIncidentCategory(row.category) || !isReportStatus(row.status)) {
    throw new Error('Supabase returned a report with an unsupported category or status.');
  }
  if (row.timing !== 'now' && row.timing !== 'previously') {
    throw new Error(`Unknown incident timing returned by Supabase: ${row.timing}`);
  }
  if (row.priority !== 'minor' && row.priority !== 'important' && row.priority !== 'high') {
    throw new Error(`Unknown report priority returned by Supabase: ${row.priority}`);
  }

  const client = getSupabaseClient();
  const [timelineResult, photosResult, station] = await Promise.all([
    client.from('report_timeline').select('*').eq('report_id', row.id).order('created_at'),
    client.from('report_photos').select('*').eq('report_id', row.id).order('created_at'),
    getStation(row.station_id),
  ]);
  if (timelineResult.error) {
    throw timelineResult.error;
  }
  if (photosResult.error) {
    throw photosResult.error;
  }

  const photos = await mapPhotos(photosResult.data);

  return {
    id: row.id,
    reference: row.reference,
    citizenId: row.citizen_id,
    category: row.category,
    timing: row.timing,
    description: row.description,
    latitude: row.latitude,
    longitude: row.longitude,
    locationLabel: row.location_label,
    district: row.district,
    sector: row.sector,
    photos,
    priority: row.priority,
    status: row.status,
    station,
    officerName: row.officer_name,
    creditsAwarded: row.credits_awarded,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    timeline: timelineResult.data.map(mapTimeline),
  };
}

async function mapPhotos(
  rows: {
    id: string;
    storage_path: string;
    mime_type: string;
    width: number | null;
    height: number | null;
    file_name: string;
    media_type?: string | null;
    duration_seconds?: number | null;
  }[],
): Promise<ReportPhoto[]> {
  if (rows.length === 0) {
    return [];
  }
  const { data, error } = await getSupabaseClient()
    .storage.from('report-evidence')
    .createSignedUrls(
      rows.map((row) => row.storage_path),
      60 * 60,
    );
  if (error) {
    throw error;
  }

  const signedUrls = new Map<string, string>();
  for (const result of data) {
    if (result.error || !result.path || !result.signedUrl) {
      throw new Error(result.error ?? 'Unable to create a private evidence URL.');
    }
    signedUrls.set(result.path, result.signedUrl);
  }

  return rows.map((row) => {
    const uri = signedUrls.get(row.storage_path);
    if (!uri) {
      throw new Error('Supabase did not return a signed URL for an evidence file.');
    }
    const mediaType = row.media_type === 'video' ? 'video' : 'photo';
    return {
      id: row.id,
      uri,
      mimeType: row.mime_type,
      width: row.width ?? undefined,
      height: row.height ?? undefined,
      fileName: row.file_name,
      mediaType,
      durationSeconds:
        mediaType === 'video' && typeof row.duration_seconds === 'number'
          ? row.duration_seconds
          : undefined,
    };
  });
}

async function mapReportList(rows: Parameters<typeof mapReport>[0][]): Promise<Report[]> {
  if (rows.length === 0) {
    return [];
  }
  const { data: photoRows, error } = await getSupabaseClient()
    .from('report_photos')
    .select('*')
    .in('report_id', rows.map((row) => row.id))
    .order('created_at');
  if (error) {
    throw error;
  }
  const photos = await mapPhotos(photoRows);
  const photosByReport = new Map<string, ReportPhoto[]>();
  for (const [index, photoRow] of photoRows.entries()) {
    const reportPhotos = photosByReport.get(photoRow.report_id) ?? [];
    reportPhotos.push(photos[index]);
    photosByReport.set(photoRow.report_id, reportPhotos);
  }

  return rows.map((row) => {
    if (!isIncidentCategory(row.category) || !isReportStatus(row.status)) {
      throw new Error('Supabase returned a report with an unsupported category or status.');
    }
    if (row.timing !== 'now' && row.timing !== 'previously') {
      throw new Error(`Unknown incident timing returned by Supabase: ${row.timing}`);
    }
    if (row.priority !== 'minor' && row.priority !== 'important' && row.priority !== 'high') {
      throw new Error(`Unknown report priority returned by Supabase: ${row.priority}`);
    }
    return {
      id: row.id,
      reference: row.reference,
      citizenId: row.citizen_id,
      category: row.category,
      timing: row.timing,
      description: row.description,
      latitude: row.latitude,
      longitude: row.longitude,
      locationLabel: row.location_label,
      district: row.district,
      sector: row.sector,
      photos: photosByReport.get(row.id) ?? [],
      priority: row.priority,
      status: row.status,
      station: null,
      officerName: row.officer_name,
      creditsAwarded: row.credits_awarded,
      rejectionReason: row.rejection_reason,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      timeline: [],
    };
  });
}

async function uploadPhoto(photo: ReportPhoto, userId: string): Promise<{
  storage_path: string;
  mime_type: string;
  width: number | null;
  height: number | null;
  file_name: string;
  media_type: 'photo' | 'video';
  duration_seconds: number | null;
}> {
  let fileBody: Blob | ArrayBuffer;
  let fileMimeType: string | undefined;
  if (Platform.OS === 'web') {
    const response = await fetch(photo.uri);
    if (!response.ok) {
      throw new Error(`Could not read evidence file ${photo.fileName ?? ''}.`);
    }
    const blob = await response.blob();
    fileBody = blob;
    fileMimeType = blob.type;
  } else {
    const localFile = new ExpoFile(photo.uri);
    if (!localFile.exists || localFile.size === 0) {
      throw new Error(`Could not read evidence file ${photo.fileName ?? ''}.`);
    }
    fileBody = await localFile.arrayBuffer();
    fileMimeType = localFile.type;
  }
  const mimeType =
    normalizeEvidenceMimeType(photo.mimeType) ??
    normalizeEvidenceMimeType(fileMimeType) ??
    getEvidenceMimeType(photo.fileName ?? photo.uri);
  if (!mimeType) {
    throw new Error('Unsupported evidence format. Choose a standard image or video file.');
  }
  const mediaType = isVideoMimeType(mimeType) ? 'video' : 'photo';
  const durationSeconds =
    mediaType === 'video' && typeof photo.durationSeconds === 'number'
      ? photo.durationSeconds
      : null;
  if (durationSeconds !== null && durationSeconds > MAX_EVIDENCE_VIDEO_SECONDS) {
    throw new Error(`Video evidence must be ${MAX_EVIDENCE_VIDEO_SECONDS} seconds or shorter.`);
  }
  const extension =
    getEvidenceExtensionForMimeType(mimeType) ??
    getEvidenceExtension(photo.fileName ?? photo.uri) ??
    (mediaType === 'video' ? 'mp4' : 'jpg');
  const storagePath = `${userId}/evidence/${Crypto.randomUUID()}.${extension}`;
  const { error } = await getSupabaseClient()
    .storage.from('report-evidence')
    .upload(storagePath, fileBody, {
      contentType: mimeType,
      upsert: false,
    });
  if (error) {
    throw error;
  }

  return {
    storage_path: storagePath,
    mime_type: mimeType,
    width: photo.width ?? null,
    height: photo.height ?? null,
    file_name: photo.fileName ?? `evidence.${extension}`,
    media_type: mediaType,
    duration_seconds: durationSeconds,
  };
}

async function getNearestStationOrNull(
  latitude: number,
  longitude: number,
): Promise<StationAssignment | null> {
  const { data, error } = await getSupabaseClient()
    .from('stations')
    .select('*')
    .eq('active', true);
  if (error) {
    throw error;
  }
  if (data.length === 0) {
    return null;
  }
  const nearest = data
    .map((station) => ({
      station: mapStation(station),
      distanceKm: distanceInKm(
        { latitude, longitude },
        { latitude: station.latitude, longitude: station.longitude },
      ),
    }))
    .sort((left, right) => left.distanceKm - right.distanceKm)[0];
  return nearest ?? null;
}

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

export const reportService = {
  create(input: CreateReportInput): Promise<Report> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError) {
        throw authError;
      }
      if (!authData.user) {
        throw new Error('You must be signed in to submit a report.');
      }

      const uploaded: { storage_path: string }[] = [];
      let reportCreated = false;
      try {
        const photoResults = await Promise.allSettled(
          input.photos.map(async (photo) => {
            return uploadPhoto(photo, authData.user.id);
          }),
        );
        const photos: Awaited<ReturnType<typeof uploadPhoto>>[] = [];
        let uploadFailed = false;
        let uploadFailure: unknown;
        for (const result of photoResults) {
          if (result.status === 'fulfilled') {
            photos.push(result.value);
            uploaded.push({ storage_path: result.value.storage_path });
          } else if (!uploadFailed) {
            uploadFailed = true;
            uploadFailure = result.reason;
          }
        }
        if (uploadFailed) {
          throw uploadFailure;
        }

        const { data: reportId, error } = await client.rpc('create_report', {
          p_category: input.category,
          p_timing: input.timing,
          p_description: input.description,
          p_latitude: input.latitude,
          p_longitude: input.longitude,
          p_location_label: input.locationLabel ?? null,
          p_district: input.district ?? null,
          p_sector: input.sector ?? null,
          p_station_id: null,
          p_photos: photos,
        });
        if (error) {
          throw error;
        }
        reportCreated = true;
        const { data: row, error: reportError } = await client
          .from('reports')
          .select('*')
          .eq('id', reportId)
          .single();
        if (reportError) {
          throw reportError;
        }
        return await mapReport(row);
      } catch (error) {
        if (reportCreated) {
          throw new AppError(
            'Your report was submitted, but its details could not be loaded. Find it in My Reports.',
            { code: 'REPORT_SUBMITTED' },
          );
        }
        if (uploaded.length > 0) {
          const { error: cleanupError } = await client.storage
            .from('report-evidence')
            .remove(uploaded.map((item) => item.storage_path));
          if (cleanupError) {
            console.error('Unable to clean up uploaded evidence after report submission failed:', cleanupError);
          }
        }
        throw error;
      }
    });
  },

  list(): Promise<Report[]> {
    return apiCall(async () => {
      const { data, error } = await getSupabaseClient()
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        throw error;
      }
      return mapReportList(data);
    });
  },

  get(reportId: string): Promise<Report> {
    return apiCall(async () => {
      const { data, error } = await getSupabaseClient()
        .from('reports')
        .select('*')
        .eq('id', reportId)
        .single();
      if (error) {
        throw error;
      }
      return mapReport(data);
    });
  },

  async stats(): Promise<DashboardStats> {
    return apiCall(async () => {
      const client = getSupabaseClient();
      const [reportsResult, transactionsResult] = await Promise.all([
        client.from('reports').select('status'),
        client.from('reward_transactions').select('credits,status'),
      ]);
      if (reportsResult.error) {
        throw reportsResult.error;
      }
      if (transactionsResult.error) {
        throw transactionsResult.error;
      }
      const approved = new Set<string>([
        'verified',
        'officer_assigned',
        'action_in_progress',
        'resolved',
      ]);
      const pending = new Set<string>([
        'submitted',
        'received',
        'under_verification',
      ]);
      const availableCredits = transactionsResult.data.reduce((total, transaction) => {
        if (transaction.credits > 0 && ['credited', 'paid'].includes(transaction.status)) {
          return total + transaction.credits;
        }
        if (
          transaction.credits < 0 &&
          ['pending', 'credited', 'paid', 'redeemed'].includes(transaction.status)
        ) {
          return total + transaction.credits;
        }
        return total;
      }, 0);

      return {
        totalReports: reportsResult.data.length,
        approvedReports: reportsResult.data.filter((report) =>
          approved.has(report.status),
        ).length,
        pendingReports: reportsResult.data.filter((report) =>
          pending.has(report.status),
        ).length,
        availableCredits,
      };
    });
  },

  nearestStation(latitude: number, longitude: number): Promise<StationAssignment> {
    return apiCall(async () => {
      const station = await getNearestStationOrNull(latitude, longitude);
      if (!station) {
        throw new Error('No police station locations are configured in Supabase.');
      }
      return station;
    });
  },

  activeCategories(): Promise<IncidentCategory[]> {
    return apiCall(async () => {
      const { data, error } = await getSupabaseClient()
        .from('incident_categories')
        .select('key')
        .eq('active', true)
        .order('sort_order');
      if (error) {
        throw error;
      }
      const categories = data.map((item) => item.key).filter(isIncidentCategory);
      if (categories.length === 0) {
        throw new Error('No active incident categories are configured.');
      }
      return categories;
    });
  },
};
