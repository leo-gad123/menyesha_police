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

export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof Error) {
    const metadata =
      typeof error === 'object' && error !== null
        ? (error as { code?: unknown; status?: unknown })
        : {};
    const networkFailure =
      error.name === 'TypeError' ||
      error.name === 'AuthRetryableFetchError' ||
      metadata.code === 'NETWORK';
    return new AppError(
      networkFailure
        ? 'Cannot reach the MENYESHA service. Check your internet connection and try again.'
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
