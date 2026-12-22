/**
 * The `envelopes` resource — create, manage, upload, send, and track envelopes.
 *
 * @packageDocumentation
 */

import type { ResolvedConfig } from "../config.js";
import type { EnvelopeStatus } from "../enums.js";
import type {
	AadhaarKycInitResponse,
	AadhaarKycInput,
	AadhaarKycStatusResponse,
	AadhaarKycVerifiedResult,
	AadhaarKycVerifyOtpRequest,
	CancelSigningRequest,
	CancelSigningResponse,
	CreateEnvelopeRequest,
	CreateEnvelopeResponse,
	DownloadUrlResponse,
	Envelope,
	EnvelopeSummary,
	EStampCheckResponse,
	GenerateUploadUrlResponse,
	SendEnvelopeRequest,
	SendEnvelopeResponse,
	SigningProgress,
	UpdateEnvelopeRequest,
	UpdateEnvelopeResponse,
} from "../models.js";
import { Page, type PaginatedResponse } from "../pagination.js";
import { encodePathSegment } from "../path-segment.js";
import type { Transport } from "../transport.js";
import { type FileInput, uploadToPresignedPost } from "../upload.js";

/** Query parameters accepted by {@link EnvelopesResource.list}. */
export interface ListEnvelopesParams {
	/** 1-indexed page number (default 1). */
	page?: number;
	/** Items per page (default 50, max 100). */
	limit?: number;
	/** Filter by envelope status. */
	status?: EnvelopeStatus;
	/** Free-text search over envelope titles. */
	search?: string;
}

/**
 * Operations on envelopes.
 *
 * Accessed via {@link SignSecureClient.envelopes}.
 */
export class EnvelopesResource {
	/**
	 * @param transport The shared HTTP transport from the client.
	 * @param config The resolved client config (used by {@link EnvelopesResource.createAndUpload}
	 *   for the direct-to-S3 upload).
	 */
	constructor(
		private readonly transport: Transport,
		private readonly config: ResolvedConfig,
	) {}

	/**
	 * Create a draft envelope and obtain a presigned upload for its PDF.
	 *
	 * @param body The envelope details (`fileName` is required; `title`,
	 *   `recipients`, and `workflow` are optional).
	 * @returns The created envelope, including the `upload` presigned POST used to
	 *   upload the PDF and the `id` for subsequent calls.
	 * @throws {import("../errors.js").ValidationError} when the body is invalid (400/422).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public create(body: CreateEnvelopeRequest): Promise<CreateEnvelopeResponse> {
		return this.transport.request<CreateEnvelopeResponse>({
			method: "POST",
			path: "/envelopes",
			body,
		});
	}

	/**
	 * List envelopes, filtered and paginated.
	 *
	 * Returns the first page synchronously and supports transparent
	 * auto-pagination: `for await (const env of await client.envelopes.list())`
	 * walks every page, reusing the same filters and `limit`.
	 *
	 * @param params Optional pagination and filters (`page`, `limit`, `status`, `search`).
	 * @returns A {@link Page} of {@link EnvelopeSummary} that is also an `AsyncIterable`.
	 * @throws {import("../errors.js").ValidationError} when a query param is invalid (400/422).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public async list(
		params: ListEnvelopesParams = {},
	): Promise<Page<EnvelopeSummary>> {
		const fetchPage = (
			page: number,
		): Promise<PaginatedResponse<EnvelopeSummary>> =>
			this.transport.request<PaginatedResponse<EnvelopeSummary>>({
				method: "GET",
				path: "/envelopes",
				query: {
					page,
					limit: params.limit,
					status: params.status,
					search: params.search,
				},
			});
		const first = await fetchPage(params.page ?? 1);
		return new Page<EnvelopeSummary>(first, fetchPage);
	}

	/**
	 * Retrieve a single envelope by id.
	 *
	 * @param envelopeId The envelope id.
	 * @returns The full {@link Envelope}.
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public get(envelopeId: string): Promise<Envelope> {
		return this.transport.request<Envelope>({
			method: "GET",
			path: `/envelopes/${encodePathSegment(envelopeId)}`,
		});
	}

	/**
	 * Update a draft envelope's title.
	 *
	 * @param envelopeId The envelope id.
	 * @param body The new title (`{ title }`, required).
	 * @returns The updated `{ id, title, updatedAt }`.
	 * @throws {import("../errors.js").ValidationError} when the body is invalid (400/422).
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not modify it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public update(
		envelopeId: string,
		body: UpdateEnvelopeRequest,
	): Promise<UpdateEnvelopeResponse> {
		return this.transport.request<UpdateEnvelopeResponse>({
			method: "PATCH",
			path: `/envelopes/${encodePathSegment(envelopeId)}`,
			body,
		});
	}

	/**
	 * Delete an envelope.
	 *
	 * @param envelopeId The envelope id.
	 * @returns Nothing (the API responds `204 No Content`).
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").ValidationError} when the envelope cannot be deleted in its current status (400).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not delete it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public delete(envelopeId: string): Promise<void> {
		return this.transport.request<void>({
			method: "DELETE",
			path: `/envelopes/${encodePathSegment(envelopeId)}`,
		});
	}

	/**
	 * Mint a fresh presigned upload for an envelope's PDF.
	 *
	 * Use this to re-upload or to replace an expired presigned URL from
	 * {@link EnvelopesResource.create}.
	 *
	 * @param envelopeId The envelope id.
	 * @returns A `{ upload, fileKey, expiresIn, maxFileSize }` upload descriptor.
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").ValidationError} when the envelope is not in an uploadable status (400).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public generateUploadUrl(
		envelopeId: string,
	): Promise<GenerateUploadUrlResponse> {
		return this.transport.request<GenerateUploadUrlResponse>({
			method: "POST",
			path: `/envelopes/${encodePathSegment(envelopeId)}/uploads`,
			body: {},
		});
	}

	/**
	 * Get a short-lived presigned URL to download the envelope's PDF.
	 *
	 * @param envelopeId The envelope id.
	 * @returns A `{ url, expiresIn, fileName }` download descriptor (URL valid ~1 hour).
	 * @throws {import("../errors.js").NotFoundError} when the envelope or file does not exist (404).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public getDownloadUrl(envelopeId: string): Promise<DownloadUrlResponse> {
		return this.transport.request<DownloadUrlResponse>({
			method: "GET",
			path: `/envelopes/${encodePathSegment(envelopeId)}/file`,
		});
	}

	/**
	 * Send an envelope for signing, notifying its recipients.
	 *
	 * @param envelopeId The envelope id.
	 * @param body Optional forward-compatible body; currently empty (`{}` is sent).
	 * @returns The send confirmation with per-recipient `actionUrl`s and the
	 *   effective workflow settings.
	 * @throws {import("../errors.js").ValidationError} when the envelope cannot be sent —
	 *   e.g. no recipients, invalid signature placement, or text not found in the PDF (400).
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not send it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public send(
		envelopeId: string,
		body: SendEnvelopeRequest = {},
	): Promise<SendEnvelopeResponse> {
		return this.transport.request<SendEnvelopeResponse>({
			method: "POST",
			path: `/envelopes/${encodePathSegment(envelopeId)}/send`,
			body,
		});
	}

	/**
	 * Get the signing progress of an envelope.
	 *
	 * Poll this after {@link EnvelopesResource.send} to track completion.
	 *
	 * @param envelopeId The envelope id.
	 * @returns The {@link SigningProgress}: overall status, counts, percentage, and
	 *   per-recipient state.
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not access it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public getStatus(envelopeId: string): Promise<SigningProgress> {
		return this.transport.request<SigningProgress>({
			method: "GET",
			path: `/envelopes/${encodePathSegment(envelopeId)}/status`,
		});
	}

	/**
	 * Request an immediate asynchronous provider status check for an e-stamp.
	 *
	 * This avoids waiting for the hourly safety poll. The request returns once the
	 * check is queued; call {@link EnvelopesResource.getStatus} for the result.
	 *
	 * @param envelopeId The e-stamped envelope id.
	 */
	public checkEStampStatus(envelopeId: string): Promise<EStampCheckResponse> {
		return this.transport.request<EStampCheckResponse>({
			method: "POST",
			path: `/envelopes/${encodePathSegment(envelopeId)}/estamp/check`,
		});
	}

	/**
	 * Retrieve Aadhaar verification pricing, active pending OTP session, and
	 * completed minimal DPDP-compliant verification records for a document.
	 *
	 * @param envelopeId The document / envelope id.
	 */
	public getAadhaarKycStatus(
		envelopeId: string,
	): Promise<AadhaarKycStatusResponse> {
		return this.transport.request<AadhaarKycStatusResponse>({
			method: "GET",
			path: `/envelopes/${encodePathSegment(envelopeId)}/aadhaar-kyc`,
		});
	}

	/**
	 * Initiate Aadhaar verification on a draft document using
	 * manual details (18+ only) or a base64 JPEG/PNG Aadhaar card front photo.
	 * Requires `consentGiven: true` under the DPDP Act.
	 *
	 * @param envelopeId The draft document / envelope id.
	 * @param body Manual details or card photo payload with DPDP consent.
	 */
	public initiateAadhaarKyc(
		envelopeId: string,
		body: AadhaarKycInput,
	): Promise<AadhaarKycInitResponse> {
		return this.transport.request<AadhaarKycInitResponse>({
			method: "POST",
			path: `/envelopes/${encodePathSegment(envelopeId)}/aadhaar-kyc`,
			body,
		});
	}

	/**
	 * Complete a pending Aadhaar verification OTP challenge initiated via
	 * {@link EnvelopesResource.create} or {@link EnvelopesResource.initiateAadhaarKyc}.
	 *
	 * @param envelopeId The draft document / envelope id.
	 * @param body The `transactionId` and numeric `otp`.
	 */
	public verifyAadhaarKycOtp(
		envelopeId: string,
		body: AadhaarKycVerifyOtpRequest,
	): Promise<AadhaarKycVerifiedResult> {
		return this.transport.request<AadhaarKycVerifiedResult>({
			method: "POST",
			path: `/envelopes/${encodePathSegment(envelopeId)}/aadhaar-kyc/verify-otp`,
			body,
		});
	}

	/**
	 * Cancel an in-progress envelope, moving it to `rejected`.
	 *
	 * @param envelopeId The envelope id.
	 * @param body Optional forward-compatible body (currently `{}` is sent).
	 * @returns A `{ message, envelopeId, status: "rejected" }` confirmation.
	 * @throws {import("../errors.js").ValidationError} when the envelope cannot be cancelled in its current status (400).
	 * @throws {import("../errors.js").NotFoundError} when the envelope does not exist (404).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").PermissionError} when the key may not cancel it (403).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx response.
	 * @throws {import("../errors.js").NetworkError | import("../errors.js").TimeoutError} on transport failure/timeout.
	 */
	public cancel(
		envelopeId: string,
		body: CancelSigningRequest = {},
	): Promise<CancelSigningResponse> {
		return this.transport.request<CancelSigningResponse>({
			method: "POST",
			path: `/envelopes/${encodePathSegment(envelopeId)}/cancel`,
			body,
		});
	}

	/**
	 * Convenience: create a draft envelope and upload its PDF in one call.
	 *
	 * Calls {@link EnvelopesResource.create}, then performs the presigned
	 * direct-to-S3 multipart upload (fields first, file last), and returns the
	 * original create response so the caller has the envelope `id`, `fileKey`, etc.
	 *
	 * @param file The PDF payload (bytes, `ArrayBuffer`, `Blob`/`File`, or a
	 *   `{ data, fileName?, contentType? }` wrapper).
	 * @param body The envelope details; `body.fileName` doubles as the upload
	 *   filename when the `file` carries none.
	 * @returns The {@link CreateEnvelopeResponse} for the created envelope.
	 * @throws {import("../errors.js").ValidationError} when the create body is invalid (400/422).
	 * @throws {import("../errors.js").AuthenticationError} when the API key is invalid (401).
	 * @throws {import("../errors.js").RateLimitError} for HTTP 429 or an exhausted API-key quota (403).
	 * @throws {import("../errors.js").ServerError} on a 5xx create response.
	 * @throws {import("../errors.js").NetworkError} when the S3 upload fails or is rejected —
	 *   the envelope was still created, so re-mint an upload URL via
	 *   {@link EnvelopesResource.generateUploadUrl} and retry the upload.
	 * @throws {import("../errors.js").TimeoutError} when creation or upload times out.
	 */
	public async createAndUpload(
		file: FileInput,
		body: CreateEnvelopeRequest,
	): Promise<CreateEnvelopeResponse> {
		const created = await this.create(body);
		await uploadToPresignedPost(
			this.config.fetchImpl,
			created.upload,
			file,
			body.fileName,
			"envelope",
			this.config.timeout,
			created.id,
		);
		return created;
	}
}
