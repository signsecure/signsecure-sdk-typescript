/**
 * The `templates` resource — reusable envelope blueprints.
 *
 * @packageDocumentation
 */

import { encodePathSegment } from "../path-segment.js";

import type { ResolvedConfig } from "../config.js";
import type { TemplateStatus } from "../enums.js";
import type { Transport } from "../transport.js";
import { Page, type PaginatedResponse } from "../pagination.js";
import { uploadToPresignedPost, type FileInput } from "../upload.js";
import type {
  CreateEnvelopeFromTemplateRequest,
  CreateEnvelopeFromTemplateResponse,
  CreateTemplateRequest,
  CreateTemplateResponse,
  DuplicateTemplateRequest,
  DuplicateTemplateResponse,
  Template,
  TemplateSummary,
  UpdateTemplateRequest,
  UpdateTemplateResponse,
} from "../models.js";

/** Field to sort {@link TemplatesResource.list} results by. */
export type TemplateSortBy = "name" | "createdAt" | "usageCount";

/** Sort direction for {@link TemplatesResource.list}. */
export type TemplateSortOrder = "asc" | "desc";

/** Query parameters accepted by {@link TemplatesResource.list}. */
export interface ListTemplatesParams {
  /** 1-indexed page number (default 1). */
  page?: number;
  /** Items per page (default 50, max 100). */
  limit?: number;
  /** Filter by template status (`active` or `archived`). */
  status?: TemplateStatus;
  /** Free-text search over template names. */
  search?: string;
  /** Field to sort by. */
  sortBy?: TemplateSortBy;
  /** Sort direction. */
  sortOrder?: TemplateSortOrder;
}

/**
 * Operations on templates.
 *
 * Accessed via {@link SignSecureClient.templates}.
 */
export class TemplatesResource {
  /**
   * @param transport The shared HTTP transport from the client.
   * @param config The resolved client config (used by {@link TemplatesResource.createAndUpload}
   *   for the direct-to-S3 upload).
   */
  constructor(
    private readonly transport: Transport,
    private readonly config: ResolvedConfig,
  ) {}

  /**
   * Create a template and obtain a presigned upload for its PDF.
   *
   * @param body The template details (`name` and `fileName` are required).
   * @returns The created template, including the `upload` presigned POST and `id`.
   * @throws {import("../errors.js").ValidationError} when the body is invalid (400/422).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public create(body: CreateTemplateRequest): Promise<CreateTemplateResponse> {
    return this.transport.request<CreateTemplateResponse>({
      method: "POST",
      path: "/templates",
      body,
    });
  }

  /**
   * List templates, filtered, sorted, and paginated.
   *
   * The returned {@link Page} is also an `AsyncIterable<TemplateSummary>` that
   * walks every page, reusing the same filters, sort, and `limit`.
   *
   * @param params Optional pagination, filters, and sort (`page`, `limit`,
   *   `status`, `search`, `sortBy`, `sortOrder`).
   * @returns A {@link Page} of {@link TemplateSummary}.
   * @throws {import("../errors.js").ValidationError} when a query param is invalid (400/422).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public async list(params: ListTemplatesParams = {}): Promise<Page<TemplateSummary>> {
    const fetchPage = (page: number): Promise<PaginatedResponse<TemplateSummary>> =>
      this.transport.request<PaginatedResponse<TemplateSummary>>({
        method: "GET",
        path: "/templates",
        query: {
          page,
          limit: params.limit,
          status: params.status,
          search: params.search,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
        },
      });
    const first = await fetchPage(params.page ?? 1);
    return new Page<TemplateSummary>(first, fetchPage);
  }

  /**
   * Retrieve a single template by id.
   *
   * @param templateId The template id.
   * @returns The full {@link Template}.
   * @throws {import("../errors.js").NotFoundError} when the template does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public get(templateId: string): Promise<Template> {
    return this.transport.request<Template>({
      method: "GET",
      path: `/templates/${encodePathSegment(templateId)}`,
    });
  }

  /**
   * Update a template's name, description, and/or workflow.
   *
   * @param templateId The template id.
   * @param body The fields to update (all optional).
   * @returns The updated `{ id, name, description, recipientsCount, updatedAt }`.
   * @throws {import("../errors.js").ValidationError} when the body is invalid (400/422).
   * @throws {import("../errors.js").NotFoundError} when the template does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public update(
    templateId: string,
    body: UpdateTemplateRequest,
  ): Promise<UpdateTemplateResponse> {
    return this.transport.request<UpdateTemplateResponse>({
      method: "PATCH",
      path: `/templates/${encodePathSegment(templateId)}`,
      body,
    });
  }

  /**
   * Delete a template.
   *
   * @param templateId The template id.
   * @returns Nothing (the API responds `204 No Content`).
   * @throws {import("../errors.js").NotFoundError} when the template does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not delete it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public delete(templateId: string): Promise<void> {
    return this.transport.request<void>({
      method: "DELETE",
      path: `/templates/${encodePathSegment(templateId)}`,
    });
  }

  /**
   * Create an envelope from a template, mapping template recipients to real ones.
   *
   * @param templateId The template id.
   * @param body The envelope `title`, the `recipientMapping`, and optional
   *   `workflow` overrides.
   * @returns A `{ envelopeId, message, status }` result for the new envelope.
   * @throws {import("../errors.js").ValidationError} when the mapping or body is invalid (400/422).
   * @throws {import("../errors.js").NotFoundError} when the template does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not use it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public createEnvelope(
    templateId: string,
    body: CreateEnvelopeFromTemplateRequest,
  ): Promise<CreateEnvelopeFromTemplateResponse> {
    return this.transport.request<CreateEnvelopeFromTemplateResponse>({
      method: "POST",
      path: `/templates/${encodePathSegment(templateId)}/documents`,
      body,
    });
  }

  /**
   * Duplicate a template.
   *
   * @param templateId The template id to copy.
   * @param body Optional `{ newName }` for the copy; defaults server-side.
   * @returns A `{ id, name, createdAt }` result for the new template.
   * @throws {import("../errors.js").ValidationError} when the body is invalid (400/422).
   * @throws {import("../errors.js").NotFoundError} when the template does not exist (404).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").PermissionError} when the key may not copy it (403).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx response.
   * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
   */
  public duplicate(
    templateId: string,
    body: DuplicateTemplateRequest = {},
  ): Promise<DuplicateTemplateResponse> {
    return this.transport.request<DuplicateTemplateResponse>({
      method: "POST",
      path: `/templates/${encodePathSegment(templateId)}/copies`,
      body,
    });
  }

  /**
   * Convenience: create a template and upload its PDF in one call.
   *
   * Calls {@link TemplatesResource.create}, then performs the presigned
   * direct-to-S3 multipart upload (fields first, file last), and returns the
   * original create response so the caller has the template `id`, `fileKey`, etc.
   *
   * @param file The PDF payload (bytes, `ArrayBuffer`, `Blob`/`File`, or a
   *   `{ data, fileName?, contentType? }` wrapper).
   * @param body The template details; `body.fileName` doubles as the upload
   *   filename when the `file` carries none.
   * @returns The {@link CreateTemplateResponse} for the created template.
   * @throws {import("../errors.js").ValidationError} when the create body is invalid (400/422).
   * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
   * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
   * @throws {import("../errors.js").ServerError} on a 5xx create response.
   * @throws {import("../errors.js").NetworkError} when the S3 upload fails or is rejected —
   *   the template was still created, so check it before starting another one.
   * @throws {import("../errors.js").TimeoutError} when creation or upload times out.
   */
  public async createAndUpload(
    file: FileInput,
    body: CreateTemplateRequest,
  ): Promise<CreateTemplateResponse> {
    const created = await this.create(body);
    await uploadToPresignedPost(
      this.config.fetchImpl,
      created.upload,
      file,
      body.fileName,
      "template",
      this.config.timeout,
      created.id,
    );
    return created;
  }
}
