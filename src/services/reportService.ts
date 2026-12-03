import { IS_MOCK_MODE } from '@/constants/config';
import type {
  CreateReportInput,
  DashboardStats,
  Report,
  StationAssignment,
} from '@/types';
import { normalizeError } from '@/utils/errors';

import { http, unwrap } from './http';
import {
  mockCreateReport,
  mockGetDashboardStats,
  mockGetMyReports,
  mockGetNearestStation,
  mockGetReport,
} from './mock/mockBackend';

async function apiCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw normalizeError(error);
  }
}

function buildReportForm(input: CreateReportInput): FormData {
  const form = new FormData();
  form.append('category', input.category);
  form.append('timing', input.timing);
  form.append('description', input.description);
  form.append('latitude', String(input.latitude));
  form.append('longitude', String(input.longitude));
  if (input.locationLabel) {
    form.append('locationLabel', input.locationLabel);
  }
  if (input.district) {
    form.append('district', input.district);
  }
  if (input.sector) {
    form.append('sector', input.sector);
  }
  input.photos.forEach((photo, index) => {
    form.append(
      'photos',
      {
        uri: photo.uri,
        name: photo.fileName ?? `evidence-${index + 1}.jpg`,
        type: photo.mimeType ?? 'image/jpeg',
      } as unknown as Blob,
    );
  });
  return form;
}

export const reportService = {
  create(input: CreateReportInput): Promise<Report> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockCreateReport(input)
        : unwrap<Report>(
            http.post('/reports', buildReportForm(input), {
              headers: { 'Content-Type': 'multipart/form-data' },
            }),
          ),
    );
  },

  list(): Promise<Report[]> {
    return apiCall(() =>
      IS_MOCK_MODE ? mockGetMyReports() : unwrap<Report[]>(http.get('/reports')),
    );
  },

  get(reportId: string): Promise<Report> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockGetReport(reportId)
        : unwrap<Report>(http.get(`/reports/${encodeURIComponent(reportId)}`)),
    );
  },

  stats(): Promise<DashboardStats> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockGetDashboardStats()
        : unwrap<DashboardStats>(http.get('/reports/stats')),
    );
  },

  nearestStation(latitude: number, longitude: number): Promise<StationAssignment> {
    return apiCall(() =>
      IS_MOCK_MODE
        ? mockGetNearestStation(latitude, longitude)
        : unwrap<StationAssignment>(
            http.get('/stations/nearest', { params: { latitude, longitude } }),
          ),
    );
  },
};
