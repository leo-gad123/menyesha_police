import axios, { type AxiosResponse } from 'axios';

import { API_BASE_URL, API_TIMEOUT_MS, IS_MOCK_MODE } from '@/constants/config';

import { getAccessToken } from './tokenStorage';

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
  },
});

http.interceptors.request.use(async (config) => {
  const token = await getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface Envelope<T> {
  data?: T;
  success?: boolean;
  message?: string;
}

export async function unwrap<T>(request: Promise<AxiosResponse<Envelope<T> | T>>): Promise<T> {
  const response = await request;
  const payload = response.data;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as Envelope<T>).data as T;
  }
  return payload as T;
}

export function assertApiMode(): void {
  if (IS_MOCK_MODE) {
    throw new Error('Real API called while the application is running in mock mode.');
  }
}

export function buildUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
