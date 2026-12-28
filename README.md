# Sign-Pad TypeScript and JavaScript SDK by SignSecure

This server-side client targets [REST API v1](https://docs.signpad.signsecure.in/docs/api-reference).
The default base URL is `https://api.signpad.signsecure.in/api/v1`.
Set `SIGNSECURE_API_KEY` in the server environment. Use a key issued for the same
[environment](https://docs.signpad.signsecure.in/docs/api-reference#environments) as the API.

## Install

Use Node.js 18 or later. From your application directory, install the ESM package from [npm](https://www.npmjs.com/package/@signsecure/sign-pad/v/1.2.0).

```bash
npm install @signsecure/sign-pad@1.2.0
```

Upgrading from `@signsecure/sdk`? Update your imports to `@signsecure/sign-pad`. The exported client and ESM usage are unchanged.

### Install from source

Extract the ZIP and keep the directory name shown in the install command.

[Download TypeScript / JavaScript SDK](https://docs.signpad.signsecure.in/sdks/signsecure-typescript.zip)

Use Node.js 18 or later. Build the ESM package, then install it in your application.

```bash
npm install --prefix ./signsecure-typescript
npm run build --prefix ./signsecure-typescript
npm install ./signsecure-typescript
```

## Check your balance

```ts
import { SignSecureClient } from "@signsecure/sign-pad";

const client = new SignSecureClient();
const credits = await client.credits.getBalance();
console.log(credits.context, credits.balance);
```

To select a workspace with an All resources key, pass `{ workspaceId: "slug:acme" }` to the constructor.

An All resources key defaults to personal data. Omit the selector for keys
bound to a single scope. Check `context` for `personal`, `organization` or
`workspace_member` before making changes.

## Send a document

Follow the [full signing example](https://github.com/signsecure/signsecure-sdk-typescript/blob/v1.2.0/examples/full-signing-workflow.ts) with a test PDF. Set `SIGNER_EMAIL` to an address you control before running it.
Sending can use credits and notify recipients. The upload helper creates a draft,
then posts the signed form and PDF to storage. Send the draft only after the upload succeeds.

[Reusable workflows](https://docs.signpad.signsecure.in/docs/api-reference/reusable-workflows) let you publish a definition and
launch a document from it. Check the run's `dispatch` result to see whether
invitations went out. See the [SDK guide](https://docs.signpad.signsecure.in/docs/api-reference/sdks#coverage-and-retries)
for operations available through REST.

## Configuration

| Option           | Type                     | Default                                  | Notes                                                        |
| ---------------- | ------------------------ | ---------------------------------------- | ----------------------------------------------------------- |
| `apiKey`         | `string`                 | `SIGNSECURE_API_KEY` env var             | Required (explicit or via env).                             |
| `workspaceId` | `string` | Omitted | Select a workspace by ID or `slug:acme`, or use `personal`. |
| `baseUrl`        | `string`                 | `https://api.signpad.signsecure.in/api/v1` | Use `http://localhost:3000/api/v1` for local dev.         |
| `timeout`        | `number` (ms)            | `30000`                                  | Per-attempt timeout; exceeding it raises `TimeoutError`.    |
| `maxRetries`     | `number`                 | `2`                                      | Up to 3 total attempts on transient GET failures.               |
| `userAgent`      | `string`                 | `signsecure-typescript/1.2.0`            | Replaces the default token.                                  |
| `defaultHeaders` | `Record<string,string>`  | `{}`                                     | Applied to API requests. Cannot override `Authorization`. |
| `fetch`          | `typeof fetch`           | global `fetch`                           | Inject a custom transport for testing.                      |

```ts
const client = new SignSecureClient({
  // Reads SIGNSECURE_API_KEY from the server environment.
  baseUrl: "http://localhost:3000/api/v1",
  timeout: 15_000,
  maxRetries: 3,
});
```

## Resources & operations

### `client.health`

```ts
await client.health.check(); // GET /health — no auth required
await client.health.info();  // GET /       — API metadata (auth required)
```

### `client.envelopes`

```ts
await client.envelopes.create(body);                 // POST   /envelopes
await client.envelopes.list({ status: "pending" });  // GET    /envelopes (paginated)
await client.envelopes.get(id);                       // GET    /envelopes/{id}
await client.envelopes.update(id, { title: "New" });  // PATCH  /envelopes/{id}
await client.envelopes.delete(id);                    // DELETE /envelopes/{id}
await client.envelopes.generateUploadUrl(id);         // POST   /envelopes/{id}/uploads
await client.envelopes.getDownloadUrl(id);            // GET    /envelopes/{id}/file
await client.envelopes.send(id);                      // POST   /envelopes/{id}/send
await client.envelopes.getStatus(id);                 // GET    /envelopes/{id}/status
await client.envelopes.checkEStampStatus(id);          // POST   /envelopes/{id}/estamp/check
await client.envelopes.cancel(id);                    // POST   /envelopes/{id}/cancel
await client.envelopes.createAndUpload(pdf, body);    // helper: create + S3 upload
```

To e-stamp before signing, create the envelope with
`workflow: { estampEnabled: true, estampConfig: { ... } }`. `send()` then returns
HTTP 202 with `status: "estamping"`. Read `(await client.envelopes.getStatus(id)).estamp`, or call
`checkEStampStatus(id)` to request a provider check without waiting for the
next scheduled check.

### `client.recipients`

```ts
await client.recipients.add(envelopeId, { recipients });         // POST   /envelopes/{id}/recipients
await client.recipients.list(envelopeId);                        // GET    /envelopes/{id}/recipients (paginated)
await client.recipients.remove(envelopeId, recipientId);         // DELETE .../recipients/{recipientId}
await client.recipients.sendReminder(envelopeId, recipientId);   // POST   .../recipients/{recipientId}/reminders
```

### `client.formFields`

```ts
await client.formFields.save(envelopeId, { fields });   // POST   /envelopes/{id}/fields
await client.formFields.list(envelopeId);               // GET    /envelopes/{id}/fields  → { items, total }
await client.formFields.deleteAll(envelopeId);          // DELETE /envelopes/{id}/fields
await client.formFields.delete(envelopeId, fieldId);    // DELETE /envelopes/{id}/fields/{fieldId}
await client.formFields.getValues(envelopeId);          // GET    /envelopes/{id}/fields/values → { items, total }
```

> `formFields.list` and `formFields.getValues` return `{ items, total }` (a flat
> count) rather than a paginated `Page`.

### `client.templates`

```ts
const tpl = await client.templates.create({ name: "NDA", fileName: "nda.pdf" }); // POST /templates
await client.templates.list({ sortBy: "usageCount", sortOrder: "desc" });        // GET  /templates (paginated)
await client.templates.get(tpl.id);                                              // GET  /templates/{id}
await client.templates.update(tpl.id, { description: "Updated" });                // PATCH /templates/{id}
await client.templates.delete(tpl.id);                                           // DELETE /templates/{id}
await client.templates.createEnvelope(tpl.id, {                                  // POST /templates/{id}/documents
  title: "NDA for Acme",
  recipientMapping: [{ templateRecipientId: "r1", name: "Sam", email: "sam@example.com" }],
});
await client.templates.duplicate(tpl.id, { newName: "NDA (copy)" });             // POST /templates/{id}/copies
await client.templates.createAndUpload(pdf, { name: "NDA", fileName: "nda.pdf" }); // helper: create + S3 upload
```

### `client.workflows`

```ts
const definitions = await client.workflows.list();
```

### `client.credits`

```ts
await client.credits.getBalance();                          // GET /credits/balance
await client.credits.listTransactions({ type: "consume" }); // GET /credits/transactions (paginated)
await client.credits.getUsage({ startDate: "2026-01-01", endDate: "2026-06-30" }); // GET /credits/usage
```

## Uploading PDFs

The API never receives PDF bytes directly. Creating an envelope or template
returns a presigned S3 POST (`upload: { url, fields }`); you then POST the file
to S3 with the policy fields first and the file part named `file` last. The
`createAndUpload` helper does all of this for you and returns the create
response so you keep the `id` and `fileKey`:

```ts
import { readFile } from "node:fs/promises";

const pdf = await readFile("./contract.pdf"); // Uint8Array | Blob | ArrayBuffer all accepted
const envelope = await client.envelopes.createAndUpload(pdf, {
  fileName: "contract.pdf",
  title: "Q3 Contract",
});
// envelope.id, envelope.fileKey, ... available here
```

A storage rejection raises a `NetworkError`. A timeout raises a `TimeoutError`.
If creation succeeded, the upload error includes the draft ID. Check that draft
before trying again. For an envelope, `await client.envelopes.generateUploadUrl(draftId)`
returns fresh form fields and a URL. Use those to upload the PDF to the existing draft.

## Error handling

Retry guidance below applies only to GET requests. A 403 usage limit requires a quota or key change.

Every failure the SDK raises descends from `SignSecureError`. HTTP errors become
an `ApiError` (or a specific subclass); transport failures become `NetworkError`
or `TimeoutError`. Use `instanceof` to branch:

```ts
import {
  SignSecureError,
  ValidationError,
  AuthenticationError,
  NotFoundError,
  RateLimitError,
} from "@signsecure/sign-pad";

try {
  await client.envelopes.create({ fileName: "contract.pdf" });
} catch (err) {
  if (err instanceof ValidationError) {
    console.error("Validation failed:", err.fieldErrors());
  } else if (err instanceof AuthenticationError) {
    console.error("Bad API key");
  } else if (err instanceof NotFoundError) {
    console.error("Not found:", err.message);
  } else if (err instanceof RateLimitError) {
    if (err.statusCode === 403) {
      console.error("API key quota exhausted. Check the key's usage limit.");
    } else if (err.retryAfter !== undefined) {
      console.error(`Rate limited. Wait ${err.retryAfter}s.`);
    } else {
      console.error("Rate limited. Back off before trying again.");
    }
  } else if (err instanceof SignSecureError) {
    console.error("SDK error:", err.message);
  } else {
    throw err;
  }
}
```

Every `ApiError` exposes `statusCode`, `code`, `message`, `details`,
`requestId`, and `timestamp`. Include the `requestId` when contacting support.

### Error class → condition

| Class                 | Condition                                                    |
| --------------------- | ----------------------------------------------------------- |
| `AuthenticationError` | HTTP 401                                                    |
| `PermissionError`     | HTTP 403 (disabled/expired/permission/ownership)           |
| `RateLimitError`      | HTTP 429, or 403 "usage limit exceeded"    |
| `NotFoundError`       | HTTP 404                                                    |
| `ValidationError`     | HTTP 400 / 422                                              |
| `ConflictError`       | HTTP 409                                                    |
| `ServerError`         | HTTP 5xx — **retryable**                                    |
| `NetworkError`        | Connection failure with no HTTP response — **retryable**   |
| `TimeoutError`        | Per-request timeout exceeded — **retryable**               |

## Pagination

List methods return a `Page<T>` exposing `items` and `pageInfo`. A `Page` is
also an `AsyncIterable`, so `for await` transparently walks every page:

```ts
// One page at a time:
const page = await client.envelopes.list({ status: "pending", limit: 50 });
console.log(page.items, page.pageInfo.hasNext);
const next = await page.getNextPage(); // null on the last page

// Every item across all pages:
for await (const envelope of await client.envelopes.list({ status: "pending" })) {
  console.log(envelope.id);
}
```

## Retries and timeouts

Each attempt has a 30-second timeout by default. The client retries GET requests
up to twice on transient failures such as HTTP 429, 5xx, timeouts or connection
errors. A 403 usage limit stops immediately. Writes and PDF uploads are
attempted once. Keep the API error's `requestId` for support.

### Repeat a request safely

A send that times out may still have worked. Give the action a key, and make the
same call with the same key to repeat it:

```ts
await client.withIdempotencyKey("order-1042-send").envelopes.send(id);
```

For 24 hours a repeated `POST` returns the first answer and does nothing new.
Use one key for one action. Without a key, check for an existing document before
you try again. See [the error codes](https://docs.signpad.signsecure.in/docs/api-reference#repeat-requests-safely)
for a key that is still in use or was used for another request.

## Versioning

This SDK follows [Semantic Versioning](https://semver.org/). The current version
is exported as a constant:

```ts
import { VERSION, SignSecureClient } from "@signsecure/sign-pad";
console.log(VERSION);                 // "1.2.0"
console.log(SignSecureClient.VERSION); // "1.2.0"
```

- **Major** — breaking changes to the public API.
- **Minor** — backward-compatible additions (new endpoints, models, options).
- **Patch** — backward-compatible bug fixes.

Unknown enum values returned by the API are preserved verbatim rather than
causing errors, so a server adding a new enum member never breaks a released
SDK. See [CHANGELOG.md](https://github.com/signsecure/signsecure-sdk-typescript/blob/v1.2.0/CHANGELOG.md) for release notes.

## License

[MIT](https://github.com/signsecure/signsecure-sdk-typescript/blob/v1.2.0/LICENSE) © SignSecure
