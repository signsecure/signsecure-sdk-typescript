/**
 * Presigned multipart upload helper shared by the `createAndUpload` convenience
 * methods on {@link EnvelopesResource} and {@link TemplatesResource}.
 *
 * The SignSecure API never receives the PDF bytes directly. Instead, creating an
 * envelope or template returns a {@link PresignedPostUpload} (`{ url, fields }`)
 * that authorizes a single direct-to-S3 `multipart/form-data` POST. Per the S3
 * presigned-POST contract, every entry of `fields` must be appended to the form
 * **first, in order**, and the file appended **last** under the field name
 * `"file"`. S3 returns `204 No Content` on success.
 *
 * @packageDocumentation
 */

import { DEFAULT_TIMEOUT_MS } from "./config.js";
import { NetworkError, TimeoutError } from "./errors.js";
import type { PresignedPostUpload } from "./models.js";

/**
 * A PDF payload accepted by the `createAndUpload` helpers.
 *
 * Several idiomatic shapes are supported so callers can pass whatever their
 * runtime produces without manual conversion:
 * - `Uint8Array` / `ArrayBuffer` — raw bytes (Node, browsers, edge runtimes).
 * - `Blob` — e.g. a browser `File` or a `Blob` from `fetch`.
 * - `{ data, fileName?, contentType? }` — raw bytes plus an explicit file name.
 *
 * When no file name is carried by the input, the enclosing request's
 * `fileName` is used as the multipart filename.
 */
export type FileInput =
  | Uint8Array
  | ArrayBuffer
  | Blob
  | {
      /** The PDF bytes. */
      data: Uint8Array | ArrayBuffer | Blob;
      /** File name to send as the multipart filename (overrides the request `fileName`). */
      fileName?: string;
      /** MIME type for the file part (defaults to `application/pdf`). */
      contentType?: string;
    };

/** The MIME type S3 expects for SignSecure PDF uploads. */
const PDF_CONTENT_TYPE = "application/pdf";

/**
 * Normalizes a {@link FileInput} into a `Blob` plus a resolved file name.
 *
 * @param input The caller-supplied file payload.
 * @param fallbackFileName File name to use when the input carries none.
 * @returns The `Blob` to append and the multipart filename to use.
 */
function toBlob(input: FileInput, fallbackFileName: string): { blob: Blob; fileName: string } {
  // Wrapper object: `{ data, fileName?, contentType? }`.
  if (
    typeof input === "object" &&
    input !== null &&
    "data" in input &&
    !(input instanceof Uint8Array) &&
    !(input instanceof ArrayBuffer) &&
    !(input instanceof Blob)
  ) {
    const wrapper = input;
    const contentType = wrapper.contentType ?? PDF_CONTENT_TYPE;
    const blob =
      wrapper.data instanceof Blob
        ? wrapper.data
        : new Blob([wrapper.data as BlobPart], { type: contentType });
    return { blob, fileName: wrapper.fileName ?? fallbackFileName };
  }

  // A Blob (or browser File) already carries its own type; reuse it.
  if (input instanceof Blob) {
    const fileName = (input as { name?: string }).name ?? fallbackFileName;
    return { blob: input, fileName };
  }

  // Raw bytes.
  const blob = new Blob([input as BlobPart], { type: PDF_CONTENT_TYPE });
  return { blob, fileName: fallbackFileName };
}

/**
 * Uploads a PDF to S3 using a presigned POST returned by a create call.
 *
 * Appends every `upload.fields` entry to the multipart form in iteration order,
 * then the file last under the name `"file"`, and POSTs to `upload.url`. No
 * `Authorization` header is sent (the request targets S3, not the SignSecure
 * API). A `204`/`2xx` response is success.
 *
 * @param fetchImpl The `fetch` implementation to use (the client's configured one).
 * @param upload The presigned POST configuration from the create response.
 * @param file The PDF payload.
 * @param fallbackFileName File name to use when `file` carries none.
 * @param resourceLabel `"envelope"` or `"template"`, used in the error message.
 * @param timeout Upload timeout in milliseconds.
 * @param resourceId ID of the already-created resource, for recovery after an upload error.
 * @throws {TimeoutError} when storage does not respond within the configured timeout.
 * @throws {NetworkError} when the S3 POST fails at the transport level, or when
 *   S3 rejects the upload (e.g. the presigned URL expired or the file exceeds
 *   the size limit).
 */
export async function uploadToPresignedPost(
  fetchImpl: typeof fetch,
  upload: PresignedPostUpload,
  file: FileInput,
  fallbackFileName: string,
  resourceLabel: "envelope" | "template",
  timeout = DEFAULT_TIMEOUT_MS,
  resourceId?: string,
): Promise<void> {
  const { blob, fileName } = toBlob(file, fallbackFileName);

  const form = new FormData();
  // S3 presigned-POST requires the policy fields *before* the file part.
  for (const [key, value] of Object.entries(upload.fields)) {
    form.append(key, value);
  }
  form.append("file", blob, fileName);

  const resource = resourceId ? `${resourceLabel} ${resourceId}` : resourceLabel;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    // Let fetch add the multipart boundary. Keep credentials off storage
    // requests and do not replay a PDF to a redirect target.
    const response = await fetchImpl(upload.url, {
      method: "POST",
      body: form,
      redirect: "manual",
      signal: controller.signal,
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      const detail = text ? ` Storage response: ${text.slice(0, 500)}` : "";
      throw new NetworkError(
        `The ${resource} was created. Storage rejected the file (HTTP ${response.status}).${detail}`,
      );
    }
  } catch (err) {
    if (controller.signal.aborted) {
      throw new TimeoutError(
        `The ${resource} was created. The upload timed out after ${timeout}ms. Check the upload before retrying.`,
        { cause: err },
      );
    }
    if (err instanceof NetworkError) throw err;
    throw new NetworkError(
      `The ${resource} was created. File upload failed: ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    );
  } finally {
    clearTimeout(timer);
  }
}
