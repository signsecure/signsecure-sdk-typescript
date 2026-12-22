/**
 * The semantic version of this SDK.
 *
 * Sent as part of the `User-Agent` header (`signsecure-typescript/<VERSION>`)
 * on every request and exported publicly so callers can log or assert it.
 */
export const VERSION = "1.0.0";

/**
 * Language identifier baked into the default `User-Agent` token.
 * Fixed per SDK; does not vary with the runtime.
 */
export const LANG_ID = "typescript";

/** Default `User-Agent` header value: `signsecure-typescript/1.0.0`. */
export const DEFAULT_USER_AGENT = `signsecure-${LANG_ID}/${VERSION}`;
