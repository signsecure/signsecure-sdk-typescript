/**
 * The `formFields` resource — place, list, read, and delete envelope form fields.
 *
 * @packageDocumentation
 */

import { encodePathSegment } from "../path-segment.js";

import type { Transport } from "../transport.js";
import type {
  FilledValue,
  FormField,
  SaveFieldsRequest,
  SaveFieldsResponse,
} from "../models.js";

/**
 * Response of {@link FormFieldsResource.list}: a flat list with a `total` count.
 *
 * Unlike the paginated envelope/template lists, form-field listing returns
 * `{ items, total }` with **no** `pageInfo` and is not auto-paged.
 */
export interface ListFormFieldsResponse {
  /** The form fields on the envelope. */
  items: FormField[];
  /** Total number of fields. */
  total: number;
}

/**
 * Response of {@link FormFieldsResource.getValues}: a flat list with a `total` count.
 *
 * Returns `{ items, total }` with **no** `pageInfo`; not auto-paged.
 */
export interface FilledValuesResponse {
  /** The filled field values. */
  items: FilledValue[];
  /** Total number of filled values. */
  total: number;
}

/**
 * Operations on the form fields of an envelope.
 *
 * Accessed via {@link SignSecureClient.formFields}.
 */
export class FormFieldsResource {
  /** @param transport The shared HTTP transport from the client. */
  constructor(private readonly transport: Transport) {}

  /**
   * Save form fields onto an envelope.
   *
   * By default this **replaces** all existing fields (`replaceExisting` defaults
   * to `true`); set it to `false` to append.
   *
   * @param envelopeId The envelope id.
   * @param body The fields to save and whether to `replaceExisting`.
   * @returns A confirmation with the saved fields and the new total.
   * @throws {import("../errors.js").ValidationError} when a field is invalid (400/422).
   * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public save(
    envelopeId: string,
    body: SaveFieldsRequest,
  ): Promise<SaveFieldsResponse> {
    return this.transport.request<SaveFieldsResponse>({
      method: "POST",
      path: `/envelopes/${encodePathSegment(envelopeId)}/fields`,
      body,
    });
  }

  /**
   * List the form fields on an envelope.
   *
   * @param envelopeId The envelope id.
   * @returns A `{ items, total }` object (not paginated).
   * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public list(envelopeId: string): Promise<ListFormFieldsResponse> {
    return this.transport.request<ListFormFieldsResponse>({
      method: "GET",
      path: `/envelopes/${encodePathSegment(envelopeId)}/fields`,
    });
  }

  /**
   * Delete **all** form fields on an envelope.
   *
   * @param envelopeId The envelope id.
   * @returns Nothing (the API responds `204 No Content`).
   * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
   * @throws {import("../errors.js").ValidationError} when the fields cannot be deleted in the envelope's current status (400).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public deleteAll(envelopeId: string): Promise<void> {
    return this.transport.request<void>({
      method: "DELETE",
      path: `/envelopes/${encodePathSegment(envelopeId)}/fields`,
    });
  }

  /**
   * Delete a single form field by id.
   *
   * @param envelopeId The envelope id.
   * @param fieldId The form field id to delete.
   * @returns Nothing (the API responds `204 No Content`).
   * @throws {import("../errors.js").NotFoundError} when the envelope or field does not exist (404).
   * @throws {import("../errors.js").ValidationError} when the field cannot be deleted in the envelope's current status (400).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public delete(envelopeId: string, fieldId: string): Promise<void> {
    return this.transport.request<void>({
      method: "DELETE",
      path: `/envelopes/${encodePathSegment(envelopeId)}/fields/${encodePathSegment(fieldId)}`,
    });
  }

  /**
   * Get the values recipients have filled into the envelope's fields.
   *
   * @param envelopeId The envelope id.
   * @returns A `{ items, total }` object of {@link FilledValue} (not paginated).
   * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public getValues(envelopeId: string): Promise<FilledValuesResponse> {
    return this.transport.request<FilledValuesResponse>({
      method: "GET",
      path: `/envelopes/${encodePathSegment(envelopeId)}/fields/values`,
    });
  }
}
