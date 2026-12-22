/**
 * `@signsecure/sdk` — the official TypeScript client for the SignSecure
 * e-signature REST API.
 *
 * @packageDocumentation
 */

// Client + configuration
export { SignSecureClient } from "./client.js";
export type { ResolvedConfig, SignSecureClientOptions } from "./config.js";
export {
	API_KEY_ENV_VAR,
	DEFAULT_BASE_URL,
	DEFAULT_MAX_RETRIES,
	DEFAULT_TIMEOUT_MS,
	resolveConfig,
} from "./config.js";
// Enums
export type {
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
export type { ApiErrorBody } from "./errors.js";
// Errors
export {
	ApiError,
	AuthenticationError,
	apiErrorFromResponse,
	ConflictError,
	isUsageLimitMessage,
	NetworkError,
	NotFoundError,
	PermissionError,
	RateLimitError,
	ServerError,
	SignSecureError,
	TimeoutError,
	ValidationError,
} from "./errors.js";
// Models
export type {
	AadhaarKycConsent,
	AadhaarKycFailedAttempt,
	AadhaarKycInitResponse,
	AadhaarKycInput,
	AadhaarKycOtpRequiredResult,
	AadhaarKycPending,
	AadhaarKycRecord,
	AadhaarKycStatusResponse,
	AadhaarKycVerifiedResult,
	AadhaarKycVerifyOtpRequest,
	AddRecipientsRequest,
	AddRecipientsResponse,
	ApiInfo,
	ApiInfoEndpoints,
	CancelSigningRequest,
	CancelSigningResponse,
	CoordinatePlacement,
	CoordinatePosition,
	CreateEnvelopeFromTemplateRequest,
	CreateEnvelopeFromTemplateResponse,
	CreateEnvelopeRequest,
	CreateEnvelopeResponse,
	CreateTemplateRequest,
	CreateTemplateResponse,
	CreateWorkflowRequest,
	CreateWorkflowResponse,
	CreditBalance,
	CreditTransaction,
	CreditUsage,
	CreditUsageBreakdown,
	CreditUsagePeriod,
	DownloadUrlResponse,
	DuplicateTemplateRequest,
	DuplicateTemplateResponse,
	Envelope,
	EnvelopeSummary,
	EStampCheckResponse,
	EStampConfig,
	EStampParty,
	EStampProgress,
	EStampQueuedResponse,
	EStampShipping,
	FieldValidationRules,
	FilledValue,
	FormField,
	FormFieldInput,
	GenerateUploadUrlResponse,
	HealthStatus,
	PageInfo,
	PresignedPostUpload,
	RadioGroupConfig,
	RadioOption,
	Recipient,
	RecipientInput,
	SaveFieldsRequest,
	SaveFieldsResponse,
	SendEnvelopeRecipient,
	SendEnvelopeRequest,
	SendEnvelopeResponse,
	SendEnvelopeWorkflow,
	SendReminderRequest,
	SendReminderResponse,
	SignaturePlacement,
	SigningProgress,
	SigningProgressRecipient,
	StandardSendEnvelopeResponse,
	Template,
	TemplateFormField,
	TemplatePrefillValue,
	TemplateRecipientInput,
	TemplateRecipientMapping,
	TemplateSummary,
	TextPlacement,
	UpdateEnvelopeRequest,
	UpdateEnvelopeResponse,
	UpdateTemplateRequest,
	UpdateTemplateResponse,
	UpdateWorkflowRequest,
	WorkflowApprovalStage,
	WorkflowConfig,
	WorkflowDefinition,
	WorkflowDetail,
	WorkflowDocumentSource,
	WorkflowExecutionPolicy,
	WorkflowLaunchRequest,
	WorkflowParticipant,
	WorkflowRun,
	WorkflowVersion,
	WorkflowVersionConfig,
} from "./models.js";
export type { PageFetcher, PaginatedResponse } from "./pagination.js";
// Pagination
export { Page } from "./pagination.js";
export type {
	FilledValuesResponse,
	GetUsageParams,
	ListEnvelopesParams,
	ListFormFieldsResponse,
	ListTemplatesParams,
	ListTransactionsParams,
	TemplateSortBy,
	TemplateSortOrder,
} from "./resources/index.js";
// Resource clients
export {
	CreditsResource,
	EnvelopesResource,
	FormFieldsResource,
	HealthResource,
	RecipientsResource,
	TemplatesResource,
	WorkflowsResource,
} from "./resources/index.js";
export type { HttpMethod, QueryValue, RequestOptions } from "./transport.js";
// Transport
export { parseRetryAfter, Transport } from "./transport.js";
export type { FileInput } from "./upload.js";
// Upload helper
export { uploadToPresignedPost } from "./upload.js";
// Version constant
export { DEFAULT_USER_AGENT, LANG_ID, VERSION } from "./version.js";
