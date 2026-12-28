# Changelog

All notable changes to `@signsecure/sdk` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-12-28

### Added

- Repeat a create, send or launch safely with `client.withIdempotencyKey(key)`. It sends the `Idempotency-Key` header with `POST` requests.
- Let a signer choose from a list of methods with `signatureMethods` on a recipient.
- Ask for an Aadhaar biometric signature with `"aadhaar_biometric"`.

## [1.1.0] - 2026-12-22

### Added

- Install the Sign-Pad TypeScript and JavaScript SDK by SignSecure as `@signsecure/sign-pad`.
- Update your imports to `@signsecure/sign-pad`. The exported client and ESM usage are unchanged.

## [1.0.0] - 2026-12-22

### Added

- Select a workspace for an All resources key and check the active credit context.
- Create, publish and run reusable workflows. Inspect the run’s dispatch status before retrying.

- Initial release of the official SignSecure TypeScript SDK.
- `SignSecureClient` with configurable `apiKey` (falls back to the
  `SIGNSECURE_API_KEY` environment variable), `baseUrl` (defaults to the
  production API), `timeout` (30s), and `maxRetries` (2).
- Public `VERSION` constant (`1.0.0`); every request sends
  `User-Agent: signsecure-typescript/1.0.0` and `Accept: application/json`.
- HTTP transport built on the global `fetch` API with zero runtime
  dependencies: JSON encode/decode, per-request timeout, and automatic GET retries
  with exponential backoff + full jitter on `429`, `5xx`, network, and timeout
  failures (honoring the `Retry-After` header).
- Typed error hierarchy: `SignSecureError` → `ApiError` →
  `AuthenticationError`, `PermissionError`, `NotFoundError`, `ValidationError`,
  `ConflictError`, `RateLimitError`, `ServerError`, plus `NetworkError` and
  `TimeoutError`. Errors carry `statusCode`, `code`, `message`, `details`,
  `requestId`, and `timestamp`.
- `Page<T>` wrapper with transparent auto-pagination via `AsyncIterable`.
- Complete typed models and enums for every API schema (envelopes, recipients,
  form fields, templates, credits, health), with wire-accurate camelCase JSON
  keys and forward-compatible handling of unknown enum values.
- Resource clients include
  - `health` — `check`, `info`.
  - `envelopes` — `create`, `list`, `get`, `update`, `delete`,
    `generateUploadUrl`, `getDownloadUrl`, `send`, `getStatus`, `cancel`.
  - `recipients` — `add`, `list`, `remove`, `sendReminder`.
  - `formFields` — `save`, `list`, `deleteAll`, `delete`, `getValues`.
  - `templates` — `create`, `list`, `get`, `update`, `delete`, `createEnvelope`,
    `duplicate`.
  - `credits` — `getBalance`, `listTransactions`, `getUsage`.
- `envelopes.createAndUpload` and `templates.createAndUpload` convenience helpers
  that create the resource and perform the presigned direct-to-S3 multipart
  upload (policy fields first, `file` part last), returning the create response.
  Accept `Uint8Array`, `ArrayBuffer`, `Blob`/`File`, or a
  `{ data, fileName?, contentType? }` wrapper as the file input.
- `TSDoc` on every public resource class, method, field, and enum value.
- Examples: `quickstart`, `full-signing-workflow`, `templates`,
  `error-handling`, and `pagination`.

[1.2.0]: https://github.com/signsecure/signsecure-sdk-typescript/releases/tag/v1.2.0
[1.1.0]: https://github.com/signsecure/signsecure-sdk-typescript/releases/tag/v1.1.0
[1.0.0]: https://github.com/signsecure/signsecure-sdk-typescript/releases/tag/v1.0.0
