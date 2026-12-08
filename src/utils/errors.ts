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

type ErrorLike = {
  message: string;
  name?: unknown;
  code?: unknown;
  status?: unknown;
};

function isErrorLike(error: unknown): error is ErrorLike {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

function isNetworkFailure(error: { name?: unknown; code?: unknown; message?: unknown }): boolean {
  if (error.name === 'AuthRetryableFetchError' || error.code === 'NETWORK') return true;
  if (error.name !== 'TypeError') return false;
  const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
  // Only treat TypeError as a connectivity failure when it looks like a fetch/network error.
  // This avoids masking programmer/config errors that also surface as TypeError.
  return (
    message.includes('failed to fetch') ||
    message.includes('network request failed') ||
    message.includes('networkerror') ||
    message.includes('load failed') ||
    message === ''
  );
}

export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof Error) {
    const metadata =
      typeof error === 'object' && error !== null
        ? (error as { code?: unknown; status?: unknown })
        : {};
    const networkFailure = isNetworkFailure({
      name: error.name,
      code: metadata.code,
      message: error.message,
    });
    return new AppError(
      networkFailure
        ? `Cannot reach the MENYESHA service. Check your internet connection and try again.${error.message ? ` (${error.message})` : ''}`
        : error.message,
      {
        code:
          typeof metadata.code === 'string'
            ? metadata.code
            : networkFailure
              ? 'NETWORK'
              : undefined,
        status: typeof metadata.status === 'number' ? metadata.status : undefined,
        details: error,
      },
    );
  }

  // Supabase returns some failures (for example PostgREST/RPC errors) as plain
  // objects instead of Error instances. Preserve their message so the UI can
  // show something more useful than a generic fallback.
  if (isErrorLike(error) && error.message.trim()) {
    const networkFailure = isNetworkFailure(error);
    return new AppError(
      networkFailure
        ? `Cannot reach the MENYESHA service. Check your internet connection and try again. (${error.message.trim()})`
        : error.message.trim(),
      {
        code:
          typeof error.code === 'string'
            ? error.code
            : networkFailure
              ? 'NETWORK'
              : undefined,
        status: typeof error.status === 'number' ? error.status : undefined,
        details: error,
      },
    );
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
  if (isErrorLike(error)) {
    return error.message.trim() || fallback;
  }
  return fallback;
}

export function isUnauthorizedError(error: unknown): boolean {
  const normalized = normalizeError(error);
  return normalized.status === 401;
}
