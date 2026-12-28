/**
 * The top-level SignSecure client.
 *
 * @packageDocumentation
 */

import {
  resolveConfig,
  validateIdempotencyKey,
  type ResolvedConfig,
  type SignSecureClientOptions,
} from "./config.js";
import { Transport } from "./transport.js";
import { VERSION } from "./version.js";
import {
  CreditsResource,
  EnvelopesResource,
  FormFieldsResource,
  HealthResource,
  RecipientsResource,
  TemplatesResource,
  WorkflowsResource,
} from "./resources/index.js";

/**
 * The main entry point to the SignSecure SDK.
 *
 * Construct one client with your API key and reuse it across your application.
 * The resource accessors — {@link SignSecureClient.health},
 * {@link SignSecureClient.envelopes}, {@link SignSecureClient.recipients},
 * {@link SignSecureClient.formFields}, {@link SignSecureClient.templates},
 * {@link SignSecureClient.credits}, and {@link SignSecureClient.workflows} — share this client's configured
 * {@link Transport} (and thus its auth, retries, and timeout).
 *
 * @example
 * ```ts
 * import { SignSecureClient } from "@signsecure/sign-pad";
 *
 * const client = new SignSecureClient({ apiKey: "signsecure_..." });
 * // or, with SIGNSECURE_API_KEY set in the environment:
 * const client = new SignSecureClient();
 *
 * const health = await client.health.check();
 * const page = await client.envelopes.list({ status: "pending" });
 * ```
 */
export class SignSecureClient {
  /** The SDK semantic version (`1.2.0`), mirrored from {@link VERSION}. */
  public static readonly VERSION = VERSION;

  /** Fully-resolved, validated configuration for this client. */
  public readonly config: ResolvedConfig;

  /**
   * The shared HTTP transport. Resource clients call `transport.request(...)`.
   * Exposed for advanced use and testing.
   */
  public readonly transport: Transport;

  /** Service health and API metadata (`/health`, `/`). */
  public readonly health: HealthResource;

  /** Create, manage, upload, send, and track envelopes. */
  public readonly envelopes: EnvelopesResource;

  /** Manage the recipients on an envelope. */
  public readonly recipients: RecipientsResource;

  /** Place, list, read, and delete envelope form fields. */
  public readonly formFields: FormFieldsResource;

  /** Reusable envelope blueprints. */
  public readonly templates: TemplatesResource;

  /** Credit balance, transaction ledger, and usage. */
  public readonly credits: CreditsResource;
  /** Reusable workflow definitions, publishing, and launching. */
  public readonly workflows: WorkflowsResource;

  /**
   * Create a new client.
   *
   * @param options Client configuration. `apiKey` falls back to the
   *   `SIGNSECURE_API_KEY` environment variable; all other options default per
   *   the SDK design contract (prod base URL, 30s timeout, 2 retries).
   * @throws {import("./errors.js").SignSecureError} when no API key is available
   *   or an option is invalid.
   */
  constructor(options: SignSecureClientOptions = {}) {
    this.config = resolveConfig(options);
    this.transport = new Transport(this.config);

    this.health = new HealthResource(this.transport);
    this.envelopes = new EnvelopesResource(this.transport, this.config);
    this.recipients = new RecipientsResource(this.transport);
    this.formFields = new FormFieldsResource(this.transport);
    this.templates = new TemplatesResource(this.transport, this.config);
    this.credits = new CreditsResource(this.transport);
    this.workflows = new WorkflowsResource(this.transport);
  }

  /**
   * A client that sends `Idempotency-Key` with every POST, so the same call can
   * be repeated safely for 24 hours. A repeated request gets the first answer
   * and does nothing new. Use one key for one action, such as sending one
   * document, and keep it until that action has succeeded.
   *
   * @example
   * ```ts
   * await client.withIdempotencyKey("order-1042-send").envelopes.send(id);
   * ```
   *
   * @param key 1 to 255 letters, digits or symbols, without spaces.
   * @throws {import("./errors.js").SignSecureError} when the key is invalid.
   */
  public withIdempotencyKey(key: string): SignSecureClient {
    const { fetchImpl, ...options } = this.config;
    const client = new SignSecureClient({ ...options, fetch: fetchImpl });
    client.config.idempotencyKey = validateIdempotencyKey(key);
    return client;
  }

  /** The base URL this client sends requests to. */
  public get baseUrl(): string {
    return this.config.baseUrl;
  }
}
