/**
 * HTTP transport layer.
 *
 * The {@link Transport} builds and sends every request: it joins the base URL
 * and path, serializes query params and JSON bodies, sets the required headers
 * (`Authorization`, `User-Agent`, `Accept`, and `Content-Type` when a body is
 * present), enforces the per-request timeout, parses the JSON error envelope
 * into the typed exception hierarchy, and retries transient GET failures with
 * exponential backoff + full jitter (honoring `Retry-After`).
 *
 * Resource clients call {@link Transport.request} — see the
 * doc comment there for the exact GET-with-query / POST-with-body shape.
 *
 * @packageDocumentation
 */

import {
  IDEMPOTENCY_HEADER,
  type ResolvedConfig,
  validateWorkspaceId,
  WORKSPACE_HEADER,
} from "./config.js";
import {
  ApiError,
  NetworkError,
  RateLimitError,
  ServerError,
  TimeoutError,
  apiErrorFromResponse,
  type ApiErrorBody,
} from "./errors.js";

/** HTTP methods used by the SDK. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/**
 * A query-string parameter value. `undefined`/`null` params are dropped;
 * arrays are serialized as repeated keys.
 */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | Array<string | number | boolean>;

/** Options for a single {@link Transport.request} call. */
export interface RequestOptions {
  /** HTTP method. */
  method: HttpMethod;
  /** Path relative to the base URL, e.g. `/envelopes` or `/envelopes/${id}`. */
  path: string;
  /** Query parameters (added to the URL; `undefined`/`null` dropped). */
  query?: Record<string, QueryValue>;
  /**
   * JSON request body. Serialized with `JSON.stringify` and sent with
   * `Content-Type: application/json`. Omit for bodyless requests.
   */
  body?: unknown;
  /** Whether this endpoint requires the `Authorization` header (default true). */
  auth?: boolean;
  /** Extra per-request headers. */
  headers?: Record<string, string>;
  /** Decode a successful response as UTF-8 text instead of JSON. */
  responseType?: "json" | "text";
}

/** Base delay for exponential backoff, in milliseconds. */
const BACKOFF_BASE_MS = 500;
/** Ceiling for any single backoff delay, in milliseconds. */
const BACKOFF_CAP_MS = 8_000;

/**
 * The shared HTTP transport. One instance is created per client and reused by
 * every resource.
 */
export class Transport {
  constructor(private readonly config: ResolvedConfig) {}

  /**
   * Send a request and return the decoded JSON body typed as `T`.
   *
   * Behavior:
   * - Joins `baseUrl + path` and appends serialized `query` params.
   * - Sets `Authorization: Bearer <apiKey>` (unless `auth: false`),
   *   `User-Agent`, `Accept: application/json`, and — when `body` is present —
   *   `Content-Type: application/json`, plus merged default/per-request headers.
   * - Applies the per-request `timeout` via `AbortController`.
   * - On a non-2xx response, parses the `{ code, message, details, requestId,
   *   timestamp }` envelope and throws the most specific {@link ApiError}.
   * - Retries GET on 429 / 5xx / network / timeout up to `maxRetries`
   *   with exponential backoff + full jitter, honoring `Retry-After`.
   *
   * A `204 No Content` (or otherwise empty body) resolves to `undefined`, so
   * callers of void endpoints should type `T` as `void`.
   *
   * @typeParam T expected decoded response type.
   */
  public async request<T>(options: RequestOptions): Promise<T> {
    const url = this.buildUrl(options.path, options.query);
    const useAuth = options.auth !== false;
    const hasBody = options.body !== undefined;

    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": this.config.userAgent,
      ...this.config.defaultHeaders,
      ...options.headers,
    };
    // Headers are case-insensitive. Never combine a caller's credential with
    // the configured key or forward it on the public health check.
    let workspaceId = this.config.workspaceId;
    // The API keeps the answer to a POST only. Other methods are not affected.
    const idempotencyKey = options.method === "POST" ? this.config.idempotencyKey : undefined;
    for (const key of Object.keys(headers)) {
      const name = key.toLowerCase();
      if (name === WORKSPACE_HEADER.toLowerCase()) {
        workspaceId ??= headers[key];
        delete headers[key];
      }
      if (name === "authorization" || name === "x-api-key") delete headers[key];
      if (idempotencyKey !== undefined && name === IDEMPOTENCY_HEADER.toLowerCase()) delete headers[key];
    }
    if (idempotencyKey !== undefined) headers[IDEMPOTENCY_HEADER] = idempotencyKey;
    if (hasBody) {
      headers["Content-Type"] = "application/json";
    }
    if (useAuth) {
      // Set last so it cannot be overridden by default/per-request headers.
      if (workspaceId !== undefined) headers[WORKSPACE_HEADER] = validateWorkspaceId(workspaceId);
      headers["Authorization"] = `Bearer ${this.config.apiKey}`;
    }

    const serializedBody = hasBody ? JSON.stringify(options.body) : undefined;

    // A lost response does not mean a send or charge failed.
    const maxRetries = options.method === "GET" ? this.config.maxRetries : 0;
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.config.timeout);
      let failure: Error;
      try {
        const response = await this.config.fetchImpl(url, {
          method: options.method,
          headers,
          body: serializedBody,
          signal: controller.signal,
          redirect: "manual",
        });
        // Keep the timeout active while reading the response body as well.
        if (response.ok) {
          return await this.decodeBody<T>(response, options.responseType);
        }
        failure = await this.errorFromResponse(response);
      } catch (err) {
        if (err instanceof ApiError) throw err;
        failure = this.normalizeTransportError(err);
      } finally {
        clearTimeout(timer);
      }

      if (attempt >= maxRetries || !this.isRetryable(failure)) throw failure;
      const retryAfterMs = failure instanceof RateLimitError && failure.retryAfter !== undefined
        ? failure.retryAfter * 1000
        : undefined;
      await this.sleep(this.backoffDelay(attempt, retryAfterMs));
    }
  }

  /** Decodes a successful response body into `T` (or `undefined` when empty). */
  private async decodeBody<T>(
    response: Response,
    responseType: "json" | "text" = "json",
  ): Promise<T> {
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    if (responseType === "text") {
      return text as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch (err) {
      throw new NetworkError(
        `Failed to parse JSON response body: ${err instanceof Error ? err.message : String(err)}`,
        { cause: err },
      );
    }
  }

  /** Parses a non-2xx response into a typed {@link ApiError}. */
  private async errorFromResponse(response: Response): Promise<ApiError> {
    const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
    let body: ApiErrorBody;
    try {
      const text = await response.text();
      const parsed: unknown = text.length > 0 ? JSON.parse(text) : null;
      body = parsed && typeof parsed === "object"
        ? parsed as ApiErrorBody
        : fallbackErrorBody(response.status);
    } catch {
      body = fallbackErrorBody(response.status);
    }
    // Guarantee the required envelope fields exist even for malformed bodies.
    const normalized: ApiErrorBody = {
      code: body.code ?? fallbackErrorBody(response.status).code,
      message: body.message ?? `HTTP ${response.status}`,
      details: body.details,
      requestId: body.requestId ?? "",
      timestamp: body.timestamp ?? new Date().toISOString(),
    };
    return apiErrorFromResponse(response.status, normalized, retryAfter);
  }

  /** Whether an error should be retried under the retry policy. */
  private isRetryable(error: unknown): boolean {
    if (error instanceof RateLimitError) return error.statusCode === 429;
    if (error instanceof ServerError) return true; // 5xx
    if (error instanceof NetworkError) return true;
    if (error instanceof TimeoutError) return true;
    return false;
  }

  /** Coerces an unknown thrown value into a transport-level SDK error. */
  private normalizeTransportError(err: unknown): Error {
    if (err instanceof TimeoutError || err instanceof NetworkError) return err;
    if (isAbortError(err)) {
      return new TimeoutError(`Request timed out after ${this.config.timeout}ms.`, { cause: err });
    }
    return new NetworkError(
      `Network request failed: ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    );
  }

  /**
   * Computes the backoff delay for a given retry attempt using exponential
   * growth with full jitter, capped at {@link BACKOFF_CAP_MS}. When a
   * `Retry-After` value is supplied it acts as a floor for the delay.
   *
   * @param attempt zero-based attempt index that just failed.
   * @param retryAfterMs optional `Retry-After` value in milliseconds.
   */
  private backoffDelay(attempt: number, retryAfterMs?: number): number {
    const ceiling = Math.min(BACKOFF_BASE_MS * 2 ** attempt, BACKOFF_CAP_MS);
    const jittered = Math.random() * ceiling; // full jitter: random(0, ceiling)
    if (retryAfterMs !== undefined && retryAfterMs > 0) {
      return Math.max(retryAfterMs, jittered);
    }
    return jittered;
  }

  /** Joins the base URL and path and appends serialized query params. */
  private buildUrl(path: string, query?: Record<string, QueryValue>): string {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(this.config.baseUrl + normalizedPath);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
          for (const item of value) url.searchParams.append(key, String(item));
        } else {
          url.searchParams.append(key, String(value));
        }
      }
    }
    return url.toString();
  }

  /** Promise-based sleep used between retries. */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/** Whether an error represents an aborted (timed-out) request. */
function isAbortError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: unknown }).name === "AbortError"
  );
}

/**
 * Parses a `Retry-After` header value into seconds.
 * Supports both delta-seconds (e.g. `"120"`) and HTTP-date formats.
 */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds);
  }
  const dateMs = Date.parse(value);
  if (!Number.isNaN(dateMs)) {
    const deltaMs = dateMs - Date.now();
    return deltaMs > 0 ? deltaMs / 1000 : 0;
  }
  return undefined;
}

/** Synthetic error envelope for responses without a parseable body. */
function fallbackErrorBody(status: number): ApiErrorBody {
  const code =
    status === 401
      ? "UNAUTHORIZED"
      : status === 403
        ? "FORBIDDEN"
        : status === 404
          ? "NOT_FOUND"
          : status >= 500
            ? "INTERNAL_SERVER_ERROR"
            : "BAD_REQUEST";
  return {
    code,
    message: `HTTP ${status}`,
    requestId: "",
    timestamp: new Date().toISOString(),
  };
}
