/**
 * The `recipients` resource — manage the recipients on an envelope.
 *
 * @packageDocumentation
 */

import { encodePathSegment } from "../path-segment.js";

import type { Transport } from "../transport.js";
import { Page, type PaginatedResponse } from "../pagination.js";
import type {
  AddRecipientsRequest,
  AddRecipientsResponse,
  Recipient,
  SendReminderRequest,
  SendReminderResponse,
} from "../models.js";

/**
 * Operations on the recipients of an envelope.
 *
 * Accessed via {@link SignSecureClient.recipients}.
 */
export class RecipientsResource {
  /** @param transport The shared HTTP transport from the client. */
  constructor(private readonly transport: Transport) {}

  /**
   * Add recipients to an envelope (append, or replace all existing).
   *
   * @param envelopeId The envelope id.
   * @param body The recipients to add and whether to `replaceExisting`
   *   (defaults to append, i.e. `false`).
   * @returns A confirmation message plus the recipients now on the envelope.
   * @throws {import("../errors.js").ValidationError} when a recipient is invalid or duplicated (400/422).
   * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public add(
    envelopeId: string,
    body: AddRecipientsRequest,
  ): Promise<AddRecipientsResponse> {
    return this.transport.request<AddRecipientsResponse>({
      method: "POST",
      path: `/envelopes/${encodePathSegment(envelopeId)}/recipients`,
      body,
    });
  }

  /**
   * List the recipients on an envelope.
   *
   * The response is paginated (`{ items, pageInfo }`); the returned {@link Page}
   * is also an `AsyncIterable<Recipient>` that walks every page automatically.
   *
   * @param envelopeId The envelope id.
   * @returns A {@link Page} of {@link Recipient}.
   * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public async list(envelopeId: string): Promise<Page<Recipient>> {
    const path = `/envelopes/${encodePathSegment(envelopeId)}/recipients`;
    const fetchPage = (page: number): Promise<PaginatedResponse<Recipient>> =>
      this.transport.request<PaginatedResponse<Recipient>>({
        method: "GET",
        path,
        query: { page },
      });
    const first = await fetchPage(1);
    return new Page<Recipient>(first, fetchPage);
  }

  /**
   * Remove a recipient from an envelope.
   *
   * @param envelopeId The envelope id.
   * @param recipientId The recipient id to remove.
   * @returns Nothing (the API responds `204 No Content`).
   * @throws {import("../errors.js").NotFoundError} when the envelope or recipient does not exist (404).
   * @throws {import("../errors.js").ValidationError} when the recipient cannot be removed in the envelope's current status (400).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public remove(envelopeId: string, recipientId: string): Promise<void> {
    return this.transport.request<void>({
      method: "DELETE",
      path: `/envelopes/${encodePathSegment(envelopeId)}/recipients/${encodePathSegment(recipientId)}`,
    });
  }

  /**
   * Send a signing reminder to a recipient.
   *
   * @param envelopeId The envelope id.
   * @param recipientId The recipient id to remind.
   * @param body Optional forward-compatible body (currently `{}` is sent).
   * @returns A confirmation with the recipient's email and the total reminders sent.
   * @throws {import("../errors.js").ValidationError} when a reminder cannot be sent (e.g. already signed, or envelope not pending) (400).
   * @throws {import("../errors.js").NotFoundError} when the envelope or recipient does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not send reminders (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public sendReminder(
    envelopeId: string,
    recipientId: string,
    body: SendReminderRequest = {},
  ): Promise<SendReminderResponse> {
    return this.transport.request<SendReminderResponse>({
      method: "POST",
      path: `/envelopes/${encodePathSegment(envelopeId)}/recipients/${encodePathSegment(recipientId)}/reminders`,
      body,
    });
  }
}
