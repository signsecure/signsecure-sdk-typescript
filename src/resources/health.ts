/**
 * The `health` resource — service health and API metadata.
 *
 * @packageDocumentation
 */

import type { Transport } from "../transport.js";
import type { ApiInfo, HealthStatus } from "../models.js";

/**
 * Health and metadata endpoints.
 *
 * Accessed via {@link SignSecureClient.health}. Note that {@link HealthResource.check}
 * is the **only** unauthenticated endpoint in the SDK; {@link HealthResource.info}
 * still requires a valid API key.
 */
export class HealthResource {
  /** @param transport The shared HTTP transport from the client. */
  constructor(private readonly transport: Transport) {}

  /**
   * Check that the API is reachable and healthy (unauthenticated).
   *
   * Sends `GET /health` with **no** `Authorization` header, so it works even
   * without a valid key — useful as a liveness probe.
   *
   * @returns The service status, server timestamp, and API version.
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError} on a transport failure.
   * @throws {import("../errors.js").TimeoutError} when the request times out.
   */
  public check(): Promise<HealthStatus> {
    return this.transport.request<HealthStatus>({
      method: "GET",
      path: "/health",
      auth: false,
    });
  }

  /**
   * Fetch API metadata: name, version, available endpoint paths, and docs URL.
   *
   * Sends `GET /` and **requires** authentication.
   *
   * @returns The API info document.
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError} on a transport failure.
   * @throws {import("../errors.js").TimeoutError} when the request times out.
   */
  public info(): Promise<ApiInfo> {
    return this.transport.request<ApiInfo>({
      method: "GET",
      path: "/",
    });
  }
}
