import axios from 'axios';

export class AppError extends Error {
  readonly code?: string;
  readonly status?: number;
  readonly details?: unknown;

  constructor(message: string, options?: { code?: string; status?: number; details?: unknown }) {
    super(message);
    this.name = 'AppError';
    this.code = options?.code;
    this.status = options?.status;
    this.details = options?.details;
  }
}

interface ServerErrorShape {
  message?: string;
  error?: string;
  code?: string;
  errors?: Record<string, string[] | string>;
}

export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ServerErrorShape | string | undefined;
    const serverMessage =
      typeof data === 'string'
        ? data
        : data?.message ?? data?.error ?? data?.errors?.message?.toString();

    if (!error.response) {
      return new AppError('Cannot reach the MENYESHA server. Check your internet connection.', {
        code: 'NETWORK',
      });
    }

    if (error.code === 'ECONNABORTED') {
      return new AppError('The request timed out. Please try again.', { code: 'TIMEOUT' });
    }

    return new AppError(serverMessage ?? 'The server could not complete this request.', {
      status: error.response.status,
      code: data && typeof data !== 'string' ? data.code : undefined,
      details: data,
    });
  }

  if (error instanceof Error) {
    return new AppError(error.message);
  }

  return new AppError('Something went wrong. Please try again.');
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof AppError) {
    return error.message || fallback;
  }
  if (error instanceof Error) {
    return error.message || fallback;
  }
  return fallback;
}

export function isUnauthorizedError(error: unknown): boolean {
  const normalized = normalizeError(error);
  return normalized.status === 401;
}
