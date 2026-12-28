/**
 * Typed request and response models mirroring the SignSecure OpenAPI schemas.
 *
 * All interface field names match the wire JSON keys exactly (camelCase), so
 * these types serialize and deserialize without any key remapping. Response
 * enums are widened with {@link OpenEnum} so unrecognized server values are
 * preserved rather than rejected.
 *
 * @packageDocumentation
 */

import type {
	CreditTransactionSource,
	CreditTransactionType,
	EmailNotificationPreference,
	EnvelopeStatus,
	EStampStatus,
	FieldFontFamily,
	FieldFontStyle,
	FieldFontWeight,
	FieldType,
	OpenEnum,
	RadioDirection,
	RadioLayout,
	RecipientRole,
	RecipientStatus,
	SignatureMethod,
	TemplateStatus,
	TextPlacementPosition,
	VerificationMethod,
	WhatsappNotificationPreference,
	WorkflowMode,
} from "./enums.js";

/**
 * Pagination metadata returned by paginated list endpoints
 * (`envelopes.list`, `templates.list`, `credits.listTransactions`,
 * `recipients.list`).
 */
export interface PageInfo {
	/** Current 1-indexed page number. */
	page: number;
	/** Number of items requested per page. */
	limit: number;
	/** Total number of items across all pages. */
	total: number;
	/** Total number of pages. */
	totalPages: number;
	/** Whether a next page exists after the current one. */
	hasNext: boolean;
	/** Whether a previous page exists before the current one. */
	hasPrevious: boolean;
}

// ---------------------------------------------------------------------------
// Signature placement (discriminated union on `type`)
// ---------------------------------------------------------------------------

/**
 * Place the signature by searching for a string in the PDF.
 * Supported with `electronic`, `aadhaar_otp` and `all`. Use coordinates for `dsc_usb`.
 */
export interface TextPlacement {
	/** Discriminator — always `"text"`. */
	type: "text";
	/** The text string to search for inside the PDF. */
	searchText: string;
	/**
	 * Page numbers to search. Omit, use `[]`, or use `[0]` to search all pages;
	 * e.g. `[1, 3]` searches only pages 1 and 3.
	 */
	pages?: number[];
	/** Place the signature `above` or `below` the found text (default `below`). */
	position?: TextPlacementPosition;
	/** Gap in PDF points between the found text and the signature (default 0). */
	gap?: number;
	/** Signature width in PDF points (default 200). */
	width?: number;
	/** Signature height in PDF points (default 50). */
	height?: number;
}

/** A single exact-coordinate signature position on one page. */
export interface CoordinatePosition {
	/** 1-indexed page number. */
	pageNumber: number;
	/** Horizontal offset in PDF points from the left edge. */
	x: number;
	/** Vertical offset in PDF points from the top edge. */
	y: number;
	/** Signature width in PDF points. */
	width?: number;
	/** Signature height in PDF points. */
	height?: number;
}

/**
 * Place the signature at exact coordinates on specific pages.
 * Valid with all signature methods.
 */
export interface CoordinatePlacement {
	/** Discriminator — always `"coordinates"`. */
	type: "coordinates";
	/** One or more exact placements. */
	positions: CoordinatePosition[];
}

/**
 * Where a recipient's signature is placed on the PDF — either text-based
 * ({@link TextPlacement}) or coordinate-based ({@link CoordinatePlacement}),
 * discriminated by the `type` field.
 */
export type SignaturePlacement = TextPlacement | CoordinatePlacement;

// ---------------------------------------------------------------------------
// Recipients
// ---------------------------------------------------------------------------

/**
 * A recipient to add to an envelope or template (request shape).
 *
 * A recipient requires a `name` plus at least one contact method (`email`,
 * `phone`, or both).
 */
export interface RecipientInput {
	/** Recipient display name. Required. */
	name: string;
	/** Recipient email. Optional when a `phone` is provided. */
	email?: string;
	/**
	 * Recipient phone in E.164 format (e.g. `+14155552671`), used for WhatsApp
	 * delivery. Optional when an `email` is provided.
	 */
	phone?: string;
	/** Signing order (used with sequential workflows). */
	order?: number;
	/** Role on the envelope (`signer`, `approver`, or `cc`). */
	role?: RecipientRole;
	/** Signature method this recipient must use. */
	signatureMethod?: SignatureMethod;
	/**
	 * The methods the signer can choose from, each listed once. Use it with
	 * `signatureMethod: "all"`.
	 */
	signatureMethods?: Exclude<SignatureMethod, "all">[];
	/** Identity verification method for this recipient. */
	verificationMethod?: VerificationMethod;
	/** Optional Aadhaar signer identity matching rule (for Aadhaar OTP signers). */
	aadhaarMatching?:
		| { enabled: false }
		| { enabled: true; name: string; lastFour: string };
	/** Where this recipient's signature is placed on the PDF. */
	signaturePlacement?: SignaturePlacement;
	/**
	 * Placeholder recipient id. Only meaningful in template context, where
	 * recipient objects may carry an `id` referenced by later field/mapping calls.
	 */
	id?: string;
}

/** A recipient as returned by the API (response shape). */
export interface Recipient {
	/** Unique recipient id. */
	id: string;
	/** Recipient display name. */
	name: string;
	/** Recipient email. Empty string for phone-only recipients. */
	email: string;
	/** Recipient phone (E.164), or `null` when the recipient has no phone. */
	phone: string | null;
	/** Role on the envelope. */
	role: OpenEnum<RecipientRole>;
	/** Signing order. */
	order: number;
	/** Per-recipient signing status. */
	status: OpenEnum<RecipientStatus>;
	/** Signature method assigned to this recipient. */
	signatureMethod: OpenEnum<SignatureMethod>;
	/** The methods this recipient can choose from, or `null` when not limited. */
	signatureMethods?: OpenEnum<SignatureMethod>[] | null;
}

// ---------------------------------------------------------------------------
// Workflow
// ---------------------------------------------------------------------------

/** A legal party printed on the e-stamp certificate. */
export interface EStampParty {
	/** Legal party name. The two party names must be different. */
	name: string;
	/** Party email address. */
	email: string;
	/** Optional 10-digit mobile number, or an empty string. */
	mobile: string;
	/** Postal address printed on the certificate. */
	address: string;
}

/** @deprecated SignCare supports digital certificates only. */
export interface EStampShipping {
	name: string;
	address: string;
	city: string;
	/** Full state name, not the two-letter stamp state code. */
	state: string;
	/** Six-digit Indian postal code. */
	pincode: string;
	/** Ten-digit mobile number. */
	mobile: string;
}

/** E-stamp purchase configuration supplied at envelope creation time. */
export interface EStampConfig {
	provider: "signcare";
	/** Use the state, article and articleCode from the same catalogue entry. */
	state: string;
	articleCode: number;
	article: string;
	amount: string;
	considerationAmount: string;
	payee?: "first-party" | "second-party";
	hardcopy?: "n";
	firstParty: EStampParty;
	secondParty: EStampParty;
}

/** Workflow configuration for an envelope or template. */
export interface WorkflowConfig {
	expiresAt?: string;
	reminderEveryHours?: number;
	/** Sequential or parallel signing. */
	mode?: WorkflowMode;
	/** Identity verification method applied to the workflow. */
	verificationMethod?: VerificationMethod;
	/** Custom message shown to recipients. */
	message?: string;
	/**
	 * URL to redirect signers/approvers back to after completing. The API appends
	 * `envelopeId`, `signerEmail`, `role`, `status`, and `event` query params.
	 */
	redirectUrl?: string;
	/** Email notification preference (default `all`). */
	emailNotifications?: EmailNotificationPreference;
	/** WhatsApp notification preference (default `none`). */
	whatsappNotifications?: WhatsappNotificationPreference;
	/** Apply a government e-stamp before recipients are notified. */
	estampEnabled?: boolean;
	/** Required whenever `estampEnabled` is true. */
	estampConfig?: EStampConfig;
	/** Mark Aadhaar verification as enabled for this draft document. */
	aadhaarKycEnabled?: boolean;
}

// ---------------------------------------------------------------------------
// Aadhaar Verification
// ---------------------------------------------------------------------------

/** DPDP consent metadata recorded alongside an Aadhaar verification check. */
export interface AadhaarKycConsent {
	given: true;
	obtainedAt: string;
	noticeVersion: string;
	purpose: string;
}

/**
 * Aadhaar verification input.
 *
 * Provide `consentGiven: true` (DPDP Act attestation), `mobile` plus either
 * `aadhaarImageBase64` (JPEG or PNG front card photo, max 4 MB; never
 * persisted) or all four manual fields (`aadhaarNumber`, `name`, `dob`,
 * `gender`, 18+ only). Default cost is 6 credits per billable check;
 * non-billable failures charge 0 credits.
 */
export interface AadhaarKycInput {
	/** 10-digit Indian mobile number (optional +91 prefix; stored masked as `XXXXXX1234`). */
	mobile: string;
	/** Explicit DPDP consent attestation confirming the individual consented to Aadhaar verification. */
	consentGiven: true;
	/** Optional DPDP privacy notice version identifier acknowledged by the individual (defaults to `"dpdp-v1"`). */
	consentNoticeVersion?: string;
	/** Optional email address stored alongside the verified identity. */
	email?: string;
	/** 12-digit Aadhaar number (required unless `aadhaarImageBase64` is provided; never persisted). */
	aadhaarNumber?: string;
	/** Full name matching the Aadhaar card (required unless `aadhaarImageBase64` is provided). */
	name?: string;
	/** Date of birth (`YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, or `DDMMYYYY`; 18+ only, never persisted). */
	dob?: string;
	/** Gender (`M`, `F`, `Male`, or `Female`; never persisted). */
	gender?: string;
	/** Base64-encoded JPEG or PNG photo of the Aadhaar card front (max 4 MB; never persisted). */
	aadhaarImageBase64?: string;
}

/** Minimal DPDP-compliant Aadhaar verification record stored on a document. */
export interface AadhaarKycRecord {
	id: string;
	transactionId: string;
	verifiedId: string;
	name: string;
	maskedAadhaar?: string;
	lastFour?: string;
	/** Masked Aadhaar-registered mobile (`XXXXXX1234`) when returned by the provider. */
	mobile?: string;
	email?: string;
	detailsAvailable: boolean;
	detailsUnavailableReason?: string;
	fieldsFilledFromImage?: string[];
	mismatches?: Array<{ field: "mobile" | "name" | "email"; entered: string; verified: string }>;
	consent?: AadhaarKycConsent;
	creditsCharged: number;
	verifiedAt: string;
	verifiedByUserId: string;
}

/** Pending UIDAI OTP challenge awaiting verification via `envelopes.verifyAadhaarKycOtp`. */
export interface AadhaarKycPending {
	submittedName?: string;
	id: string;
	transactionId: string;
	/** Masked mobile number (`XXXXXX1234`). */
	mobile: string;
	email?: string;
	consent?: AadhaarKycConsent;
	message: string;
	createdAt: string;
	expiresAt: string;
}

/** Immediate verified Aadhaar verification outcome. */
export interface AadhaarKycVerifiedResult {
	status: "verified";
	record: AadhaarKycRecord;
	message: string;
	creditsCharged: number;
	remainingCredits: number;
}

/** Pending OTP challenge returned when Aadhaar verification requires UIDAI OTP. */
export interface AadhaarKycOtpRequiredResult {
	status: "otp_required";
	transactionId: string;
	message: string;
	expiresAt: string;
	creditsPerVerification: number;
}

/** Union result returned by create-document or initiate Aadhaar verification calls. */
export type AadhaarKycInitResponse =
	| AadhaarKycVerifiedResult
	| AadhaarKycOtpRequiredResult;

/** Request body for `envelopes.verifyAadhaarKycOtp`. */
export interface AadhaarKycVerifyOtpRequest {
	transactionId: string;
	otp: string;
}

export interface AadhaarKycFailedAttempt {
	id: string;
	attemptedAt: string;
	attemptedByUserId?: string;
	mobile?: string;
	usedCardPhoto?: boolean;
	reason: string;
	isBillable: boolean;
	creditsCharged: number;
}

/** Response body for `envelopes.getAadhaarKycStatus`. */
export interface AadhaarKycStatusResponse {
	creditsPerVerification: number;
	availableCredits: number;
	hasEnoughCredits: boolean;
	walletType: "personal" | "workspace";
	providerConfigured: boolean;
	verifications: AadhaarKycRecord[];
	failedAttempts: AadhaarKycFailedAttempt[];
	pendingOtp: AadhaarKycPending | null;
}

// ---------------------------------------------------------------------------
// Envelopes
// ---------------------------------------------------------------------------

/** Request body for `envelopes.create`. */
export interface CreateEnvelopeRequest {
	/** Name for the PDF file, e.g. `contract.pdf`. Required. */
	fileName: string;
	/** Envelope title. Defaults to `fileName` when omitted. */
	title?: string;
	/** Recipients to attach at creation time. */
	recipients?: RecipientInput[];
	/** Workflow configuration. */
	workflow?: WorkflowConfig;
	/** Optional Offline Aadhaar KYC verification to execute during document creation. */
	aadhaarKyc?: AadhaarKycInput;
}

/**
 * Presigned POST configuration for a direct-to-S3 multipart upload.
 *
 * Append every entry of `fields` to the multipart form **first, in order**,
 * then append the file **last** under the field name `file`.
 */
export interface PresignedPostUpload {
	/** The S3 endpoint URL to POST the multipart form to. */
	url: string;
	/** Form fields to append before the file, in iteration order. */
	fields: Record<string, string>;
}

/** Response body for `envelopes.create`. */
export interface CreateEnvelopeResponse {
	/** New envelope id. */
	id: string;
	/** Envelope title. */
	title: string;
	/** PDF file name. */
	fileName: string;
	/** Envelope status, typically `draft`. */
	status: OpenEnum<EnvelopeStatus>;
	/** Storage key for the file. */
	fileKey: string;
	/** Presigned upload configuration — use to upload the PDF to S3. */
	upload: PresignedPostUpload;
	/** Seconds until the presigned upload expires. */
	expiresIn: number;
	/** Maximum allowed file size in bytes (e.g. 10485760 = 10MB). */
	maxFileSize: number;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
	/** Number of recipients added at creation time. */
	recipientsAdded: number;
	/** Present when `aadhaarKyc` was provided during creation. */
	aadhaarKyc?: AadhaarKycInitResponse;
}

/** Full envelope as returned by `envelopes.get`. */
export interface Envelope {
	/** Envelope id. */
	id: string;
	/** Envelope title. */
	title: string;
	/** Envelope status. */
	status: OpenEnum<EnvelopeStatus>;
	/** Storage key for the file. */
	fileKey: string | null;
	/** Whether Offline Aadhaar KYC is enabled on this document. */
	aadhaarKycEnabled?: boolean;
	/** Completed privacy-safe Offline Aadhaar KYC records attached to this document. */
	aadhaarKycVerifications?: AadhaarKycRecord[];
	aadhaarKycFailedAttempts?: AadhaarKycFailedAttempt[];
	expiresAt?: string | null;
	firstSentForSigningAt?: string | null;
	rejectionReason?: string | null;
	rejectedByName?: string | null;
	rejectedAt?: string | null;
	expiredAt?: string | null;
	filesPurgeAt?: string | null;
	filesDeletedAt?: string | null;
	/** Active unexpired Offline Aadhaar KYC OTP session, if any. */
	aadhaarKycPending?: AadhaarKycPending | null;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
	/** Last-update timestamp (ISO-8601). */
	updatedAt: string;
}

/** Condensed envelope shape returned by `envelopes.list`. */
export interface EnvelopeSummary {
	/** Envelope id. */
	id: string;
	/** Envelope title. */
	title: string;
	/** Envelope status. */
	status: OpenEnum<EnvelopeStatus>;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
	/** Last-update timestamp (ISO-8601). */
	updatedAt: string;
	/** Total number of recipients on the envelope. */
	totalRecipients: number;
	/** Number of recipients that have completed their action. */
	completedActions: number;
}

/** Response body for `envelopes.update`. */
export interface UpdateEnvelopeResponse {
	/** Envelope id. */
	id: string;
	/** Updated title. */
	title: string;
	/** Update timestamp (ISO-8601). */
	updatedAt: string;
}

/** Request body for `envelopes.update`. */
export interface UpdateEnvelopeRequest {
	/** New envelope title. Required. */
	title: string;
}

/** Response body for `envelopes.generateUploadUrl`. */
export interface GenerateUploadUrlResponse {
	/** Presigned upload configuration. */
	upload: PresignedPostUpload;
	/** Storage key for the file. */
	fileKey: string;
	/** Seconds until the presigned upload expires. */
	expiresIn: number;
	/** Maximum allowed file size in bytes. */
	maxFileSize: number;
}

/** Response body for `envelopes.getDownloadUrl`. */
export interface DownloadUrlResponse {
	/** Presigned download URL (valid ~1 hour). */
	url: string;
	/** Seconds until the download URL expires. */
	expiresIn: number;
	/** Original file name. */
	fileName: string;
}

// ---------------------------------------------------------------------------
// Recipient collection requests
// ---------------------------------------------------------------------------

/** Request body for `recipients.add`. */
export interface AddRecipientsRequest {
	/** Recipients to add. Required. */
	recipients: RecipientInput[];
	/** Replace existing recipients instead of appending (default `false`). */
	replaceExisting?: boolean;
}

/** Response body for `recipients.add`. */
export interface AddRecipientsResponse {
	/** Human-readable confirmation message. */
	message: string;
	/** The recipients now on the envelope. */
	recipients: Recipient[];
}

/**
 * Request body for `recipients.sendReminder`.
 *
 * The API currently accepts no fields (the reminder targets the recipient in the
 * path); this is an empty, forward-compatible body and is optional.
 */
export interface SendReminderRequest {
	/** Optional custom message to include with the reminder (forward-compatible). */
	message?: string;
}

/** Response body for `recipients.sendReminder`. */
export interface SendReminderResponse {
	recipientPhone: string | null;
	deliveries: Array<{ channel: "email" | "whatsapp"; status: "queued" | "failed" }>;
	resendAvailableAt: string | null;
	/** Human-readable confirmation message. */
	message: string;
	/** The recipient the reminder was sent to. */
	recipientId: string;
	/** The recipient's email. */
	recipientEmail: string;
	/** Number of email reminders queued for this recipient. */
	remindersSent: number;
}

// ---------------------------------------------------------------------------
// Form fields
// ---------------------------------------------------------------------------

/** Optional validation rules applied when a recipient fills a field. */
export interface FieldValidationRules {
	/** Minimum numeric value (for `number` fields). */
	min?: number;
	/** Maximum numeric value (for `number` fields). */
	max?: number;
	/** Regular expression the value must match. */
	pattern?: string;
	/** Minimum text length. */
	minLength?: number;
	/** Maximum text length (also enforced by the PDF engine). */
	maxLength?: number;
}

/** A single option within a radio group. */
export interface RadioOption {
	/** Stored value when this option is selected. Required. */
	value: string;
	/** Label rendered next to the radio button. Defaults to `value`. */
	label?: string;
	/** Page for this option (MANUAL layout only). */
	pageNumber?: number;
	/** Horizontal position in PDF points (MANUAL layout only). */
	x?: number;
	/** Vertical position in PDF points (MANUAL layout only). */
	y?: number;
	/** Option width in PDF points (MANUAL layout only). */
	width?: number;
	/** Option height in PDF points (MANUAL layout only). */
	height?: number;
}

/** Configuration for a `radio` form field. */
export interface RadioGroupConfig {
	/** The radio options. Required. */
	options: RadioOption[];
	/** `AUTO` (default) lays out from the field origin; `MANUAL` uses per-option positions. */
	layout?: RadioLayout;
	/** Stacking direction for AUTO layout. */
	direction?: RadioDirection;
	/** Origin-to-origin stride between consecutive options in PDF points. */
	spacing?: number;
	/** Radio button diameter in PDF points. */
	radioSize?: number;
	/** Font size for option labels. */
	labelFontSize?: number;
}

/**
 * A form field to place on an envelope (request shape).
 * The `type`, `fieldKey`, `pageNumber`, `x`, `y`, `width`, and `height` fields
 * are required; the rest are type-specific styling/behavior options.
 */
export interface FormFieldInput {
	/** Field type. Required. */
	type: FieldType;
	/** Unique key for the field within the envelope. Required. */
	fieldKey: string;
	/** 1-indexed page number. Required. */
	pageNumber: number;
	/** Horizontal offset in PDF points from the left edge. Required. */
	x: number;
	/** Vertical offset in PDF points from the top edge. Required. */
	y: number;
	/** Field width in PDF points. Required. */
	width: number;
	/** Field height in PDF points. Required. */
	height: number;
	/** Field label. Required for `checkbox` when `showLabel` is `true`. */
	label?: string;
	/** Whether the field is required (default `false`). */
	required?: boolean;
	/** Placeholder text. */
	placeholder?: string;
	/** Assigns the field to a recipient (must exist on the envelope). */
	recipientId?: string;
	/** Pre-filled value (string, number, or boolean). */
	defaultValue?: string | number | boolean;
	/** Render `text`/`textarea` as a multi-line box. */
	multiline?: boolean;
	/** Render the `label` next to a `checkbox`. */
	showLabel?: boolean;
	/** Choices for `dropdown` fields. */
	options?: string[];
	/** Configuration for `radio` fields. */
	radioGroup?: RadioGroupConfig;
	/** Validation rules. */
	validation?: FieldValidationRules;
	/** Whether the field is read-only (default `false`). */
	readOnly?: boolean;
	/** Text font family. */
	fontFamily?: FieldFontFamily;
	/** Text font weight. */
	fontWeight?: FieldFontWeight;
	/** Text font style. */
	fontStyle?: FieldFontStyle;
	/** Text font size in points (6–72). Auto-sized when omitted. */
	fontSize?: number;
	/** Text color as a hex string, e.g. `#1a1a1a`. */
	textColor?: string;
	/** Checkbox glyph size in PDF points. */
	checkboxSize?: number;
	/** Checkbox label font size (8–24). */
	checkboxLabelFontSize?: number;
}

/** A form field as returned by the API (response shape). */
export interface FormField {
	/** Form field id. */
	id: string;
	/** Field type. */
	type: OpenEnum<FieldType>;
	/** Unique key within the envelope. */
	fieldKey: string;
	/** 1-indexed page number. */
	pageNumber: number;
	/** Horizontal offset in PDF points. */
	x: number;
	/** Vertical offset in PDF points. */
	y: number;
	/** Field width in PDF points. */
	width: number;
	/** Field height in PDF points. */
	height: number;
	/** Field label. */
	label?: string;
	/** Whether the field is required. */
	required?: boolean;
	/** Whether the field is read-only. */
	readOnly?: boolean;
	/** Recipient the field is assigned to. */
	recipientId?: string;
	/** Pre-filled value (any JSON type). */
	defaultValue?: unknown;
	/** Placeholder text. */
	placeholder?: string;
	/** Choices for `dropdown` fields. */
	options?: string[];
	/** Validation rules. */
	validation?: FieldValidationRules;
	/** Whether `text`/`textarea` is multi-line. */
	multiline?: boolean;
	/** Whether the `checkbox` label is shown. */
	showLabel?: boolean;
	/** Text font family. */
	fontFamily?: OpenEnum<FieldFontFamily>;
	/** Text font weight. */
	fontWeight?: OpenEnum<FieldFontWeight>;
	/** Text font style. */
	fontStyle?: OpenEnum<FieldFontStyle>;
	/** Text font size in points. */
	fontSize?: number;
	/** Text color as a hex string. */
	textColor?: string;
	/** Checkbox glyph size in PDF points. */
	checkboxSize?: number;
	/** Checkbox label font size. */
	checkboxLabelFontSize?: number;
	/** Radio group configuration. */
	radioGroup?: RadioGroupConfig;
}

/** Request body for `formFields.save`. */
export interface SaveFieldsRequest {
	/** Fields to save. Required. */
	fields: FormFieldInput[];
	/** Replace existing fields instead of appending (default `true`). */
	replaceExisting?: boolean;
}

/** Response body for `formFields.save`. */
export interface SaveFieldsResponse {
	/** Human-readable confirmation message. */
	message: string;
	/** The saved fields. */
	fields: FormField[];
	/** Total number of fields now on the envelope. */
	total: number;
}

/** A single filled form-field value, as returned by `formFields.getValues`. */
export interface FilledValue {
	/** Filled-value record id. */
	id: string;
	/** The form field this value belongs to. */
	fieldId: string;
	/** The recipient that filled the value. */
	recipientId: string;
	/** The filled value (untyped JSON — varies by field type). */
	value: unknown;
	/** Timestamp the value was filled (ISO-8601). */
	filledAt: string;
}

// ---------------------------------------------------------------------------
// Signing workflow
// ---------------------------------------------------------------------------

/** Request body for `envelopes.send` — an empty object; body is optional. */
export type SendEnvelopeRequest = Record<string, never>;

/** A recipient entry in a `SendEnvelopeResponse`. */
export interface SendEnvelopeRecipient {
	/** Recipient id. */
	id: string;
	/** Recipient name. */
	name: string;
	/** Recipient email. */
	email: string;
	/** Recipient role. */
	role: string;
	/** Signing order. */
	order: number;
	/** Recipient status. */
	status: string;
	/** URL the recipient uses to complete their action. */
	actionUrl: string;
}

/** The workflow summary echoed back in a `SendEnvelopeResponse`. */
export interface SendEnvelopeWorkflow {
	/** Signing mode. */
	mode?: string;
	/** Verification method. */
	verificationMethod?: string;
	/** Custom message. */
	message?: string;
	/** Reminder cadence in hours. */
	reminderEveryHours?: number;
	/** Expiry timestamp (ISO-8601). */
	expiresAt?: string;
	/** Email notification preference. */
	emailNotifications?: OpenEnum<EmailNotificationPreference>;
	/** WhatsApp notification preference. */
	whatsappNotifications?: OpenEnum<WhatsappNotificationPreference>;
}

/** Normal response body for `envelopes.send` when e-stamping is disabled. */
export interface StandardSendEnvelopeResponse {
	/** Human-readable confirmation message. */
	message: string;
	/** The envelope id. */
	envelopeId: string;
	/** The signing stage has started. */
	status: "pending";
	/** The recipients the envelope was sent to. */
	recipients: SendEnvelopeRecipient[];
	/** The effective workflow settings. */
	workflow: SendEnvelopeWorkflow;
}

/** HTTP 202 response when `envelopes.send` queues an e-stamp purchase. */
export interface EStampQueuedResponse {
	success: true;
	estamp: true;
	estampStatus: "queued";
	message: string;
	envelopeId: string;
	status: "estamping";
}

/** Send either starts signing immediately or queues the e-stamp prerequisite. */
export type SendEnvelopeResponse =
	| StandardSendEnvelopeResponse
	| EStampQueuedResponse;

/** A recipient's progress entry in a `SigningProgress`. */
export interface SigningProgressRecipient {
	role: OpenEnum<RecipientRole>;
	/** Recipient name. */
	name: string;
	/** Recipient email. */
	email: string;
	/** Recipient signing status. */
	status: OpenEnum<RecipientStatus>;
	/** Timestamp the recipient signed (ISO-8601), if signed. */
	signedAt?: string | null;
	/** Signing order. */
	order: number;
}

/** Optional e-stamp state returned by `envelopes.getStatus`. */
export interface EStampProgress {
	enabled: boolean;
	status: OpenEnum<EStampStatus> | null;
	transactionId: string | null;
	reference: string | null;
	certificateId: string | null;
	initiatedAt: string | null;
	pollAttempts: number;
	lastError: string | null;
}

/** Response body for `envelopes.getStatus`. */
export interface SigningProgress {
	expiresAt?: string | null;
	rejectedAt?: string | null;
	expiredAt?: string | null;
	rejectionReason?: string | null;
	rejectedByName?: string | null;
	filesPurgeAt?: string | null;
	filesDeletedAt?: string | null;
	/** The envelope id. */
	envelopeId: string;
	/** Envelope status. */
	status: OpenEnum<EnvelopeStatus>;
	/** Number of signers and approvers, excluding CC. */
	totalRecipients: number;
	/** Number of participants who signed or approved. */
	completedCount: number;
	/** Completion percentage (0–100). */
	percentage: number;
	/** Per-recipient progress. */
	recipients: SigningProgressRecipient[];
	/** Present while or after the envelope's e-stamp prerequisite runs. */
	estamp?: EStampProgress;
}

/** Response from requesting an immediate asynchronous e-stamp provider check. */
export interface EStampCheckResponse {
	envelopeId: string;
	queued: boolean;
	estampStatus: OpenEnum<EStampStatus> | null;
	message: string;
}

/**
 * Request body for `envelopes.cancel`.
 *
 * The API currently accepts no fields; this is an empty, forward-compatible body
 * and is optional.
 */
export interface CancelSigningRequest {
	/** Optional reason for cancellation (forward-compatible). */
	reason?: string;
}

/** Response body for `envelopes.cancel`. */
export interface CancelSigningResponse {
	/** Human-readable confirmation message. */
	message: string;
	/** The envelope id. */
	envelopeId: string;
	/** Envelope status after cancellation — always `rejected`. */
	status: OpenEnum<"rejected">;
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

/** Placeholder role configuration; real contacts are supplied when using it. */
export interface TemplateRecipientInput
	extends Omit<RecipientInput, "signaturePlacement" | "aadhaarMatching"> {
	id?: string;
	signaturePlacement?: RecipientInput["signaturePlacement"] | null;
}

export interface TemplateFormField extends Omit<FormFieldInput, "recipientId"> {
	id: string;
	assignee:
		| { type: "recipient"; templateRecipientId: string }
		| { type: "sender_prefill" };
	textAlign?: "left" | "center" | "right";
}

export interface TemplatePrefillValue {
	fieldId: string;
	fieldKey: string;
	value: string | boolean | number | string[];
}

/** Request body for `templates.create`. */
export interface CreateTemplateRequest {
	/** Template name. Required. */
	name: string;
	/** Name for the PDF file, e.g. `nda-template.pdf`. Required. */
	fileName: string;
	/** Template description. */
	description?: string;
	/** Predefined recipients. */
	recipients?: TemplateRecipientInput[];
	/** Workflow configuration. */
	workflow?: WorkflowConfig;
	/** Recipient fields and sender-prefill fields stored on the template. */
	formFields?: TemplateFormField[];
}

/** Response body for `templates.create`. */
export interface CreateTemplateResponse {
	/** New template id. */
	id: string;
	/** Template name. */
	name: string;
	/** PDF file name. */
	fileName: string;
	/** Storage key for the file. */
	fileKey: string;
	/** Presigned upload configuration. */
	upload: PresignedPostUpload;
	/** Seconds until the presigned upload expires. */
	expiresIn: number;
	/** Maximum allowed file size in bytes. */
	maxFileSize: number;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
	/** Number of recipients on the template. */
	recipientsCount: number;
}

/** Full template as returned by `templates.get`. */
export interface Template {
	/** Template id. */
	id: string;
	/** Template name. */
	name: string;
	/** Template description. */
	description: string;
	/** PDF file name. */
	fileName: string;
	/** File size in bytes. */
	fileSize: number;
	/** Template status. */
	status: OpenEnum<TemplateStatus>;
	/** Predefined recipients. */
	recipients: (TemplateRecipientInput & { id: string })[];
	formFields: TemplateFormField[];
	/** Workflow configuration. */
	workflow: WorkflowConfig;
	/** Number of times the template has been used. */
	usageCount: number;
	/** Last-used timestamp (ISO-8601). */
	lastUsedAt: string;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
	/** Last-update timestamp (ISO-8601). */
	updatedAt: string;
}

/** Condensed template shape returned by `templates.list`. */
export interface TemplateSummary {
	/** Template id. */
	id: string;
	/** Template name. */
	name: string;
	/** Template description. */
	description: string;
	/** PDF file name. */
	fileName: string;
	/** Template status. */
	status: OpenEnum<TemplateStatus>;
	/** Number of times the template has been used. */
	usageCount: number;
	/** Number of recipients on the template. */
	recipientsCount: number;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
	/** Last-update timestamp (ISO-8601). */
	updatedAt: string;
}

/** Request body for `templates.update`. */
export interface UpdateTemplateRequest {
	recipients?: TemplateRecipientInput[];
	formFields?: TemplateFormField[];
	/** Archive a template or restore it for use. */
	status?: TemplateStatus;
	/** New template name. */
	name?: string;
	/** New template description. */
	description?: string;
	/** New workflow configuration. */
	workflow?: WorkflowConfig;
}

/** Response body for `templates.update`. */
export interface UpdateTemplateResponse {
	status: OpenEnum<TemplateStatus>;
	formFieldsCount: number;
	/** Template id. */
	id: string;
	/** Template name. */
	name: string;
	/** Template description. */
	description: string;
	/** Number of recipients on the template. */
	recipientsCount: number;
	/** Update timestamp (ISO-8601). */
	updatedAt: string;
}

// Reusable workflows

export type WorkflowDefinitionStatus = "draft" | "published" | "archived";
export type WorkflowVersionStatus = "draft" | "published" | "archived";
export type WorkflowApprovalStatus =
	| "not_required"
	| "pending"
	| "approved"
	| "rejected";

export interface WorkflowParticipant {
	key: string;
	label: string;
	role?: "signer" | "approver" | "cc";
	order: number;
	signatureMethod?: SignatureMethod;
	/**
	 * The methods the signer can choose from, each listed once. Use it with
	 * `signatureMethod: "all"`.
	 */
	signatureMethods?: Exclude<SignatureMethod, "all">[];
	verificationMethod?: VerificationMethod;
	required?: boolean;
}

export interface WorkflowDocumentSource {
	templateId: string;
	label: string;
	required?: boolean;
}

export interface WorkflowApprovalStage {
	id?: string;
	name: string;
	order: number;
	targetType: "user" | "team" | "role";
	targetId: string;
	requirement?: "any" | "all";
}

export interface WorkflowExecutionPolicy {
	mode?: WorkflowMode;
	verificationMethod?: VerificationMethod;
	expiresInDays?: number;
	reminderEveryHours?: number;
	message?: string;
	redirectUrl?: string;
	emailNotifications?: EmailNotificationPreference;
	whatsappNotifications?: WhatsappNotificationPreference;
	estampEnabled?: boolean;
	estampConfig?: EStampConfig;
	requireFinalSenderConfirmation?: boolean;
}

export interface WorkflowVersionConfig {
	documents: WorkflowDocumentSource[];
	participants: WorkflowParticipant[];
	execution?: WorkflowExecutionPolicy;
	approvalStages?: WorkflowApprovalStage[];
	allowedOverrides?: Array<
		"message" | "expiresAt" | "reminderEveryHours" | "redirectUrl" | "documents"
	>;
}

export interface WorkflowDefinition {
	id: string;
	organizationId: string | null;
	name: string;
	description: string | null;
	status: WorkflowDefinitionStatus;
	ownerId: string;
	custodianUserId: string;
	latestPublishedVersion: number | null;
	createdAt: string;
	updatedAt: string;
}

export interface WorkflowVersion {
	id: string;
	workflowDefinitionId: string;
	version: number;
	status: WorkflowVersionStatus;
	config: WorkflowVersionConfig;
	createdById: string;
	publishedById: string | null;
	publishedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface WorkflowDetail extends WorkflowDefinition {
	versions: WorkflowVersion[];
	draftVersion?: WorkflowVersion;
}

export interface WorkflowAccessInput {
	subjectType: "workspace" | "team";
	subjectId: string | null;
}

export interface CreateWorkflowRequest {
	name: string;
	description?: string;
	config: WorkflowVersionConfig;
	access?: WorkflowAccessInput[];
}

export interface CreateWorkflowResponse {
	definition: WorkflowDefinition;
	version: WorkflowVersion;
}

export interface UpdateWorkflowRequest {
	name?: string;
	description?: string | null;
	config?: WorkflowVersionConfig;
}

export interface WorkflowRecipientValue {
	participantKey: string;
	name: string;
	email?: string;
	phone?: string;
}

export interface WorkflowPrefillValue {
	fieldId: string;
	fieldKey: string;
	value: string | boolean | number | string[];
}

export interface WorkflowLaunchRequest {
	title: string;
	recipients: WorkflowRecipientValue[];
	prefillValues?: WorkflowPrefillValue[];
	overrides?: {
		message?: string;
		expiresAt?: string;
		reminderEveryHours?: number;
		redirectUrl?: string;
	};
	idempotencyKey?: string;
}

export interface WorkflowRun {
	envelopeId: string;
	workflowDefinitionId: string;
	workflowVersionId: string;
	approvalStatus: WorkflowApprovalStatus;
	dispatch:
		| { attempted: false }
		| { attempted: true; success: true }
		| { attempted: true; success: false; error: string };
}

/** A single template-recipient → real-recipient mapping entry. */
export interface TemplateRecipientMapping {
	aadhaarMatching?: RecipientInput["aadhaarMatching"];
	/** The template recipient id to map from. Required. */
	templateRecipientId: string;
	/** Real recipient name. Required. */
	name: string;
	/** Real recipient email. Optional when a phone is provided. */
	email?: string;
	/** Real recipient phone (E.164). Optional when an email is provided. */
	phone?: string;
}

/** Request body for `templates.createEnvelope`. */
export interface CreateEnvelopeFromTemplateRequest {
	prefillValues?: TemplatePrefillValue[];
	/** Envelope title. Required. */
	title: string;
	/** Mapping of template recipients to real recipients. Required. */
	recipientMapping: TemplateRecipientMapping[];
	/** Workflow overrides. */
	workflow?: WorkflowConfig;
}

/** Response body for `templates.createEnvelope`. */
export interface CreateEnvelopeFromTemplateResponse {
	/** The new envelope's id. */
	envelopeId: string;
	/** Human-readable confirmation message. */
	message: string;
	/** Envelope status, typically `draft`. */
	status: OpenEnum<EnvelopeStatus>;
}

/** Request body for `templates.duplicate`. */
export interface DuplicateTemplateRequest {
	/** Name for the copy. Defaults server-side when omitted. */
	newName?: string;
}

/** Response body for `templates.duplicate`. */
export interface DuplicateTemplateResponse {
	/** The new template's id. */
	id: string;
	/** The new template's name. */
	name: string;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
}

// ---------------------------------------------------------------------------
// Credits
// ---------------------------------------------------------------------------

/** Spendable balance. Member keys only expose their own allowance. */
export interface CreditBalance {
	context: OpenEnum<"personal" | "organization" | "workspace_member">;
	balance: number;
	totalUsed?: number;
	totalAdded?: number;
	organizationId?: string;
	walletBalance?: number;
	allocatedCredits?: number;
	usedAllocatedCredits?: number;
	remainingCredits?: number;
}

/** A single credit ledger transaction. */
export interface CreditTransaction {
	/** Transaction id. */
	id: string;
	/** Transaction type. */
	type: OpenEnum<CreditTransactionType>;
	/** Credit amount. */
	amount: number;
	/** Balance after the transaction. */
	balanceAfter: number | null;
	/** Short reason code. */
	reason: string;
	/** Human-readable description. */
	description: string | null;
	documentId: string | null;
	/** Related signature method, if any. */
	signatureMethod: string | null;
	/** Transaction source. */
	source: OpenEnum<CreditTransactionSource>;
	/** Creation timestamp (ISO-8601). */
	createdAt: string;
}

/** The date period echoed in a `CreditUsage` response. */
export interface CreditUsagePeriod {
	startDate: string | null;
	endDate: string | null;
}

/** Only reasons present in the requested period appear in this map. */
export type CreditUsageBreakdown = Record<string, number | undefined>;

/** Response body for `credits.getUsage`. */
export interface CreditUsage {
	/** Total credits used in the period. */
	totalUsed: number;
	/** The period covered. */
	period: CreditUsagePeriod;
	/** Per-category breakdown. */
	breakdown: CreditUsageBreakdown;
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

/** Response body for `health.check`. */
export interface HealthStatus {
	/** Health status, e.g. `"healthy"`. */
	status: string;
	/** Server timestamp (ISO-8601). */
	timestamp: string;
	/** API version. */
	version: string;
}

/** The `endpoints` map in an `ApiInfo` response. */
export interface ApiInfoEndpoints {
	/** Envelopes endpoint path. */
	envelopes: string;
	/** Credits endpoint path. */
	credits: string;
	/** Templates endpoint path. */
	templates: string;
	estamping: string;
	workflows: string;
	reports: string;
}

/** Response body for `health.info`. */
export interface ApiInfo {
	/** API name. */
	name: string;
	/** API version. */
	version: string;
	/** Map of available endpoint paths. */
	endpoints: ApiInfoEndpoints;
	/** Documentation URL. */
	documentation?: string;
}
