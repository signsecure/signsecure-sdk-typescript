/**
 * Client configuration types and resolution.
 *
 * @packageDocumentation
 */

import { SignSecureError } from "./errors.js";
import { DEFAULT_USER_AGENT } from "./version.js";

/** Default production base URL (already includes the `/api/v1` prefix). */
export const DEFAULT_BASE_URL = "https://api.signpad.signsecure.in/api/v1";

/** Default per-request timeout in milliseconds (30 seconds). */
export const DEFAULT_TIMEOUT_MS = 30_000;

/** Default maximum number of retries (i.e. up to 3 total attempts). */
export const DEFAULT_MAX_RETRIES = 2;

/** Environment variable consulted for the API key when none is passed. */
export const API_KEY_ENV_VAR = "SIGNSECURE_API_KEY";

/**
 * Options accepted by the {@link SignSecureClient} constructor.
 *
 * Only `apiKey` is effectively required, and even it falls back to the
 * `SIGNSECURE_API_KEY` environment variable. All other options have defaults
 * matching the cross-SDK design contract.
 */
export interface SignSecureClientOptions {
	/**
	 * API key (`signsecure_...`). If omitted, the SDK reads the
	 * `SIGNSECURE_API_KEY` environment variable. If neither is present, the
	 * constructor throws a configuration error.
	 */
	apiKey?: string;
	/** Workspace ID, slug:<slug>, or personal. Omit to use the key's default scope. */
	workspaceId?: string;
	/**
	 * Base URL for the API. Defaults to the production URL
	 * (`https://api.signpad.signsecure.in/api/v1`). Use `http://localhost:3000/api/v1`
	 * for local development. Any trailing slash is trimmed before joining paths.
	 */
	baseUrl?: string;
	/**
	 * Per-request timeout in milliseconds (default 30000). Applies to each
	 * individual HTTP attempt, not the whole retry sequence.
	 */
	timeout?: number;
	/**
	 * Maximum number of retries for transient GET failures (default 2 → up to 3 total
	 * attempts).
	 */
	maxRetries?: number;
	/**
	 * `User-Agent` base token. Defaults to `signsecure-typescript/1.2.0`. Callers
	 * may append a suffix; the base token is always present.
	 */
	userAgent?: string;
	/**
	 * Extra headers merged into every request. Cannot override `Authorization`.
	 */
	defaultHeaders?: Record<string, string>;
	/**
	 * Custom `fetch` implementation (for testing or non-standard runtimes).
	 * Defaults to the global `fetch`.
	 */
	fetch?: typeof fetch;
}

/**
 * Fully-resolved configuration with all defaults applied and the API key
 * validated. Produced by {@link resolveConfig} and consumed by the transport.
 */
export interface ResolvedConfig {
	/** Validated API key. */
	apiKey: string;
	/** Optional workspace selector for authenticated requests. */
	workspaceId?: string;
	/** Base URL with any trailing slash trimmed. */
	baseUrl: string;
	/** Per-request timeout in milliseconds. */
	timeout: number;
	/** Maximum retries. */
	maxRetries: number;
	/** Resolved `User-Agent` header value. */
	userAgent: string;
	/** Extra default headers. */
	defaultHeaders: Record<string, string>;
	/** The `fetch` implementation to use. */
	fetchImpl: typeof fetch;
	/** Set by `client.withIdempotencyKey()`. Sent with every POST. */
	idempotencyKey?: string;
}

/**
 * Reads `SIGNSECURE_API_KEY` from the environment, guarding against runtimes
 * where `process` is not defined (e.g. some edge/browser contexts).
 */
function readApiKeyFromEnv(): string | undefined {
	try {
		const env = (
			globalThis as { process?: { env?: Record<string, string | undefined> } }
		).process?.env;
		const value = env?.[API_KEY_ENV_VAR];
		return value && value.length > 0 ? value : undefined;
	} catch {
		return undefined;
	}
}

/** @internal */
export const WORKSPACE_HEADER = "X-SignSecure-Workspace-Id";

/** Reject empty selectors before they can silently target personal resources. */
export function validateWorkspaceId(value: string): string {
	if (typeof value !== "string" || !value || value === "slug:" || /[^\x21-\x7e]|,/.test(value)) {
		throw new SignSecureError("Expected a workspace ID, slug:<slug>, or personal.");
	}
	return value;
}

/** @internal */
export const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** Reject a key the API would refuse before anything is sent. */
export function validateIdempotencyKey(value: string): string {
	if (typeof value !== "string" || !/^[\x21-\x7e]{1,255}$/.test(value)) {
		throw new SignSecureError(
			"An idempotency key must be 1 to 255 letters, digits or symbols, without spaces.",
		);
	}
	return value;
}

/**
 * Validates and normalizes {@link SignSecureClientOptions} into a
 * {@link ResolvedConfig}, applying defaults and the `SIGNSECURE_API_KEY`
 * environment fallback.
 *
 * @throws {SignSecureError} when no API key is available, or when a supplied
 *   `timeout`/`maxRetries` is invalid, or when no `fetch` is available.
 */
export function resolveConfig(
	options: SignSecureClientOptions = {},
): ResolvedConfig {
	const apiKey = options.apiKey ?? readApiKeyFromEnv();
	if (!apiKey) {
		throw new SignSecureError(
			`Missing API key. Pass \`apiKey\` to the client or set the ${API_KEY_ENV_VAR} environment variable.`,
		);
	}

	const workspaceId = options.workspaceId ?? Object.entries(options.defaultHeaders ?? {})
		.find(([name]) => name.toLowerCase() === WORKSPACE_HEADER.toLowerCase())?.[1];
	if (workspaceId !== undefined) validateWorkspaceId(workspaceId);

	const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
	if (!Number.isFinite(timeout) || timeout <= 0) {
		throw new SignSecureError(
			`Invalid \`timeout\`: expected a positive number of milliseconds, got ${timeout}.`,
		);
	}

	const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
	if (!Number.isInteger(maxRetries) || maxRetries < 0) {
		throw new SignSecureError(
			`Invalid \`maxRetries\`: expected a non-negative integer, got ${maxRetries}.`,
		);
	}

	const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");

	const fetchImpl = options.fetch ?? globalThis.fetch;
	if (typeof fetchImpl !== "function") {
		throw new SignSecureError(
			"No `fetch` implementation available. Use Node 18+ or a runtime with global fetch, or pass a `fetch` option.",
		);
	}

	return {
		apiKey,
		workspaceId,
		baseUrl,
		timeout,
		maxRetries,
		userAgent: options.userAgent ?? DEFAULT_USER_AGENT,
		defaultHeaders: options.defaultHeaders ?? {},
		fetchImpl,
	};
}
