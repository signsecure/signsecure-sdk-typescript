/**
 * Pagination primitives shared by all paginated list resources.
 *
 * @packageDocumentation
 */

import type { PageInfo } from "./models.js";

/** The raw JSON shape of a paginated list response: `{ items, pageInfo }`. */
export interface PaginatedResponse<T> {
  /** The items on this page. */
  items: T[];
  /** Pagination metadata for this page. */
  pageInfo: PageInfo;
}

/**
 * Signature of the function a {@link Page} uses to fetch a specific page.
 * Given a 1-indexed page number, it resolves to that page's raw response.
 */
export type PageFetcher<T> = (page: number) => Promise<PaginatedResponse<T>>;

/**
 * A single page of results plus transparent auto-pagination.
 *
 * A `Page` exposes the current page's `items` and `pageInfo`, and is itself an
 * `AsyncIterable<T>` that walks every subsequent page starting from this one —
 * so `for await (const item of page) { ... }` iterates the entire result set,
 * re-issuing the same filtered request with `page += 1` while `hasNext` is true.
 *
 * @typeParam T item type on the page (e.g. `EnvelopeSummary`).
 */
export class Page<T> implements AsyncIterable<T> {
  /** The items on this page. */
  public readonly items: T[];
  /** Pagination metadata for this page. */
  public readonly pageInfo: PageInfo;

  /** @internal Fetches an arbitrary page for auto-pagination. */
  private readonly fetcher: PageFetcher<T>;

  /**
   * @param response The raw `{ items, pageInfo }` response for this page.
   * @param fetcher Function that fetches any page by number, reusing the same
   *   filters and limit — used to advance during auto-pagination.
   */
  constructor(response: PaginatedResponse<T>, fetcher: PageFetcher<T>) {
    this.items = response.items;
    this.pageInfo = response.pageInfo;
    this.fetcher = fetcher;
  }

  /** Whether a next page exists after this one. */
  public hasNextPage(): boolean {
    return this.pageInfo.hasNext;
  }

  /**
   * Fetch the next page, or `null` when this is the last page.
   * Errors from the fetch propagate to the caller.
   */
  public async getNextPage(): Promise<Page<T> | null> {
    if (!this.pageInfo.hasNext) return null;
    const next = await this.fetcher(this.pageInfo.page + 1);
    return new Page<T>(next, this.fetcher);
  }

  /**
   * Yields every item across this and all subsequent pages, transparently
   * advancing pages while `hasNext` is true. Fetch errors are thrown, not
   * swallowed. Alias-friendly: also used by the `AsyncIterable` protocol.
   */
  public async *iterAll(): AsyncGenerator<T, void, void> {
    // Yield the current page first, then walk forward.
    let current: Page<T> | null = this;
    while (current) {
      for (const item of current.items) {
        yield item;
      }
      current = await current.getNextPage();
    }
  }

  /** {@link Page} is an async-iterable over all items across all pages. */
  public [Symbol.asyncIterator](): AsyncIterator<T> {
    return this.iterAll();
  }
}
