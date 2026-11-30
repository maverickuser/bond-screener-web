// Errors of the screener API client (LLD 3.2): every failure the client reports is an ApiError with
// one kind, so the query lifecycle and withRetries decide by kind, never by message text.

/** ApiErrorKind is the class of a failed call. */
export type ApiErrorKind =
  'throttled' | 'unavailable' | 'network' | 'client' | 'server' | 'timeout';

/** ApiError is a failed screener call: its kind and, for an HTTP error status, that status. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  /** Creates an error of `kind`, with the HTTP `status` when the server answered with one. */
  constructor(kind: ApiErrorKind, status?: number) {
    super(
      status === undefined
        ? `screener call failed: ${kind}`
        : `screener call failed: ${kind} (${status})`,
    );
    this.name = 'ApiError';
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

/** errorForStatus returns the error for a non-2xx status: 429, 503, other 4xx, otherwise server. */
export function errorForStatus(status: number): ApiError {
  if (status === 429) {
    return new ApiError('throttled', status);
  }
  if (status === 503) {
    return new ApiError('unavailable', status);
  }
  return new ApiError(status >= 400 && status < 500 ? 'client' : 'server', status);
}
