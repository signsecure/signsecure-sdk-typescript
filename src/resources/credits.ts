/**
 * The `credits` resource — balance, transaction ledger, and usage.
 *
 * @packageDocumentation
 */

import type { CreditTransactionType } from "../enums.js";
import type { Transport } from "../transport.js";
import { Page, type PaginatedResponse } from "../pagination.js";
import type { CreditBalance, CreditTransaction, CreditUsage } from "../models.js";

/** Query parameters accepted by {@link CreditsResource.listTransactions}. */
export interface ListTransactionsParams {
  /** 1-indexed page number (default 1). */
  page?: number;
  /** Items per page (default 50, max 100). */
  limit?: number;
  /** Filter by transaction type (`consume`, `add`, or `refund`). */
  type?: CreditTransactionType;
}

/** Query parameters accepted by {@link CreditsResource.getUsage}. */
export interface GetUsageParams {
  /** Start of the usage period, `YYYY-MM-DD`. */
  startDate?: string;
  /** End of the usage period, `YYYY-MM-DD`. */
  endDate?: string;
}

/**
 * Operations on the account's credit ledger.
 *
 * Accessed via {@link SignSecureClient.credits}.
 */
export class CreditsResource {
  /** @param transport The shared HTTP transport from the client. */
  constructor(private readonly transport: Transport) {}

  /**
   * Get the current credit balance.
   *
   * The shape varies by the key's `context`: personal keys return
   * `balance`/`totalUsed`/`totalAdded`; organization keys additionally return
   * `organizationId` and either `walletBalance` (owner/admin) or
   * `allocated`/`used` (member). {@link CreditBalance} models all of these with a
   * required `context` discriminator and optional context-specific fields.
   *
   * @returns The {@link CreditBalance}.
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not read the balance (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public getBalance(): Promise<CreditBalance> {
    return this.transport.request<CreditBalance>({
      method: "GET",
      path: "/credits/balance",
    });
  }

  /**
   * List credit ledger transactions, filtered and paginated.
   *
   * The returned {@link Page} is also an `AsyncIterable<CreditTransaction>` that
   * walks every page, reusing the same filter and `limit`.
   *
   * @param params Optional pagination and `type` filter.
   * @returns A {@link Page} of {@link CreditTransaction}.
   * @throws {import("../errors.js").ValidationError} when a query param is invalid (400/422).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public async listTransactions(
    params: ListTransactionsParams = {},
  ): Promise<Page<CreditTransaction>> {
    const fetchPage = (page: number): Promise<PaginatedResponse<CreditTransaction>> =>
      this.transport.request<PaginatedResponse<CreditTransaction>>({
        method: "GET",
        path: "/credits/transactions",
        query: {
          page,
          limit: params.limit,
          type: params.type,
        },
      });
    const first = await fetchPage(params.page ?? 1);
    return new Page<CreditTransaction>(first, fetchPage);
  }

  /**
   * Get credit usage over a date range, broken down by category.
   *
   * @param params Optional `startDate`/`endDate` (`YYYY-MM-DD`); the API applies
   *   defaults when omitted.
   * @returns The {@link CreditUsage}: total, period, and per-category breakdown.
   * @throws {import("../errors.js").ValidationError} when a date param is invalid (400/422).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public getUsage(params: GetUsageParams = {}): Promise<CreditUsage> {
    return this.transport.request<CreditUsage>({
      method: "GET",
      path: "/credits/usage",
      query: {
        startDate: params.startDate,
        endDate: params.endDate,
      },
    });
  }
}
