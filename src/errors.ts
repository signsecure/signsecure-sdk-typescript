/**
 * Typed error hierarchy for the SignSecure SDK.
 *
 * Every error the SDK throws descends from {@link SignSecureError}, so a single
 * `catch (err) { if (err instanceof SignSecureError) ... }` captures everything
 * originating from this library. HTTP responses with a non-2xx status become an
 * {@link ApiError} (or one of its status-specific subclasses); transport-level
 * problems become {@link NetworkError} or {@link TimeoutError}.
 *
 * @packageDocumentation
 */

/**
 * Shape of the JSON error envelope returned by the SignSecure API.
 *
 * Every non-2xx response body conforms to this shape (`code`, `message`,
 * `requestId`, and `timestamp` are always present; `details` varies by `code`).
 */
export interface ApiErrorBody {
  /** Machine-readable error code, e.g. `"VALIDATION_ERROR"`, `"NOT_FOUND"`. */
  code: string;
  /** Human-readable explanation of what went wrong. */
  message: string;
  /**
   * Structured, code-specific context (e.g. field errors for
   * `VALIDATION_ERROR`). Absent for many codes. Kept as raw JSON.
   */
  details?: unknown;
  /** Unique request identifier — quote this when contacting support. */
  requestId: string;
  /** ISO-8601 timestamp of when the error was generated. */
  timestamp: string;
}

/**
 * Base class for **every** error thrown by the SignSecure SDK.
 *
 * Catch this to handle all SDK-originating failures uniformly.
 */
export class SignSecureError extends Error {
  /**
   * The underlying cause, when this error wraps another (e.g. the native
   * `fetch` failure behind a {@link NetworkError}).
   */
  public override readonly cause?: unknown;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "SignSecureError";
    this.cause = options?.cause;
    // Restore prototype chain so `instanceof` works when compiled to older targets.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Raised when the SDK receives a non-2xx HTTP response from the API.
 *
 * Carries the parsed error envelope ({@link ApiErrorBody}) plus the HTTP
 * status code. The SDK raises the most specific subclass it can (see
 * {@link AuthenticationError}, {@link ValidationError}, etc.); a bare
 * `ApiError` is used for unmapped 4xx statuses.
 */
export class ApiError extends SignSecureError {
  /** HTTP status code of the response (e.g. `404`). */
  public readonly statusCode: number;
  /** Machine-readable error code from the envelope (e.g. `"NOT_FOUND"`). */
  public readonly code: string;
  /** Raw, code-specific `details` payload, or `undefined` when absent. */
  public readonly details: unknown;
  /** Unique request identifier for support/debugging. */
  public readonly requestId: string;
  /** ISO-8601 timestamp reported by the server. */
  public readonly timestamp: string;

  constructor(
    statusCode: number,
    body: ApiErrorBody,
    options?: { cause?: unknown },
  ) {
    super(body.message, options);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = body.code;
    this.details = body.details;
    this.requestId = body.requestId;
    this.timestamp = body.timestamp;
  }

  /**
   * Convenience typed accessor for `VALIDATION_ERROR` field errors.
   *
   * Returns the `details.validation.fieldErrors` map (field path → messages)
   * when present, otherwise `undefined`.
   */
  public fieldErrors(): Record<string, string[]> | undefined {
    const details = this.details as
      | { validation?: { fieldErrors?: Record<string, string[]> } }
      | undefined;
    return details?.validation?.fieldErrors;
  }
}

/** HTTP 401 — the API key is missing, invalid, or revoked. */
export class AuthenticationError extends ApiError {
  constructor(statusCode: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(statusCode, body, options);
    this.name = "AuthenticationError";
  }
}

/**
 * HTTP 403 (non-rate-limit) — the API key is disabled, expired, lacks the
 * required permission, or does not own the target resource.
 */
export class PermissionError extends ApiError {
  constructor(statusCode: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(statusCode, body, options);
    this.name = "PermissionError";
  }
}

/** HTTP 404 — the requested resource does not exist. */
export class NotFoundError extends ApiError {
  constructor(statusCode: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(statusCode, body, options);
    this.name = "NotFoundError";
  }
}

/**
 * HTTP 400 / 422 — the request failed validation or was otherwise malformed.
 *
 * Inspect {@link ApiError.fieldErrors} for per-field messages when `code` is
 * `VALIDATION_ERROR`.
 */
export class ValidationError extends ApiError {
  constructor(statusCode: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(statusCode, body, options);
    this.name = "ValidationError";
  }
}

/** HTTP 409 — the request conflicts with existing state (e.g. duplicate entry). */
export class ConflictError extends ApiError {
  constructor(statusCode: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(statusCode, body, options);
    this.name = "ConflictError";
  }
}

/**
 * HTTP 429 or a 403 for an exhausted API-key quota.
 *
 * Only GET requests returning 429 are retried. When the server provides a `Retry-After` header,
 * its parsed value (in **seconds**) is exposed via {@link RateLimitError.retryAfter}.
 */
export class RateLimitError extends ApiError {
  /** Suggested wait time in seconds from the `Retry-After` header, if present. */
  public readonly retryAfter?: number;

  constructor(
    statusCode: number,
    body: ApiErrorBody,
    options?: { cause?: unknown; retryAfter?: number },
  ) {
    super(statusCode, body, options);
    this.name = "RateLimitError";
    this.retryAfter = options?.retryAfter;
  }
}

/** HTTP 5xx — the server encountered an unexpected error. **Retryable on GET requests.** */
export class ServerError extends ApiError {
  constructor(statusCode: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(statusCode, body, options);
    this.name = "ServerError";
  }
}

/**
 * A transport-level failure with no HTTP response — connection refused, DNS
 * failure, connection reset, TLS error, etc. **Retryable on GET requests.**
 */
export class NetworkError extends SignSecureError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "NetworkError";
  }
}

/**
 * A single HTTP attempt exceeded the configured per-request `timeout`.
 * **Retryable on GET requests.**
 */
export class TimeoutError extends SignSecureError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "TimeoutError";
  }
}

/**
 * Maps an HTTP status code + parsed error envelope to the most specific
 * {@link ApiError} subclass.
 *
 * The mapping is primarily status-driven; `code`/`message` refine the 400 and
 * 403 buckets per the SDK design contract:
 * - 400/422 → {@link ValidationError}
 * - 401 → {@link AuthenticationError}
 * - 403 with a usage-limit message → {@link RateLimitError} (no retries);
 *   any other 403 → {@link PermissionError}
 * - 404 → {@link NotFoundError}
 * - 409 → {@link ConflictError}
 * - 429 → {@link RateLimitError}
 * - 5xx → {@link ServerError}
 * - unmapped 4xx → base {@link ApiError}; unmapped >=500 → {@link ServerError}
 *
 * @param statusCode HTTP status code of the response.
 * @param body Parsed error envelope.
 * @param retryAfter Parsed `Retry-After` value in seconds, if any.
 */
export function apiErrorFromResponse(
  statusCode: number,
  body: ApiErrorBody,
  retryAfter?: number,
): ApiError {
  if (statusCode === 429) {
    return new RateLimitError(statusCode, body, { retryAfter });
  }
  if (statusCode === 401) {
    return new AuthenticationError(statusCode, body);
  }
  if (statusCode === 403) {
    // A finite API-key quota has a distinct 403 message.
    if (isUsageLimitMessage(body.message)) {
      return new RateLimitError(statusCode, body, { retryAfter });
    }
    return new PermissionError(statusCode, body);
  }
  if (statusCode === 404) {
    return new NotFoundError(statusCode, body);
  }
  if (statusCode === 409) {
    return new ConflictError(statusCode, body);
  }
  if (statusCode === 400 || statusCode === 422) {
    return new ValidationError(statusCode, body);
  }
  if (statusCode >= 500) {
    return new ServerError(statusCode, body);
  }
  // Unmapped 4xx (or any other non-2xx) — base ApiError, non-retryable.
  return new ApiError(statusCode, body);
}

/**
 * Whether a 403 message indicates that the API key has exhausted its quota.
 */
export function isUsageLimitMessage(message: string | undefined): boolean {
  return typeof message === "string" && /usage limit exceeded/i.test(message);
}
