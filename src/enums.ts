/**
 * String-literal-union enums mirroring the SignSecure API's enum schemas.
 *
 * These are TypeScript string-literal unions rather than `enum` declarations so
 * their runtime values are exactly the wire strings and they compose cleanly
 * with the models. To keep deserialization forward-compatible, response-facing
 * enums are widened with `(string & {})` so an unrecognized server value is
 * preserved verbatim rather than crashing — while known values still autocomplete.
 *
 * @packageDocumentation
 */

/**
 * Utility that widens a string-literal union to also accept any other string,
 * preserving unknown server-sent enum values without losing autocomplete on the
 * known members. Used for enums that appear in **responses**.
 */
export type OpenEnum<T extends string> = T | (string & {});

/** Lifecycle status of an envelope. */
export type EnvelopeStatus =
	| "draft"
	| "estamping"
	| "pending"
	| "completed"
	| "rejected"
	| "expired"
	| "failed";

/** Lifecycle status of the asynchronous e-stamp step. */
export type EStampStatus =
	| "queued"
	| "processing"
	| "pending"
	| "completed"
	| "failed";

/** Role a recipient plays on an envelope. */
export type RecipientRole = "signer" | "approver" | "cc";

/**
 * Signature method a recipient must use.
 * - `electronic`, `aadhaar_otp` and `aadhaar_biometric` support text- and
 *   coordinate-based placement.
 * - `dsc_usb` requires coordinate-based placement.
 * - `all` lets the signer choose at signing time. Use `signatureMethods` to
 *   limit the choice.
 */
export type SignatureMethod =
  | "electronic"
  | "dsc_usb"
  | "aadhaar_otp"
  | "aadhaar_biometric"
  | "all";

/** How a recipient's identity is verified before signing. */
export type VerificationMethod =
  | "link_only"
  | "email_verification"
  | "whatsapp_verification"
  | "email_or_whatsapp_verification";

/** Whether recipients sign sequentially (in order) or in parallel. */
export type WorkflowMode = "sequential" | "parallel";

/**
 * When email notifications are sent to recipients.
 * Defaults to `all` when omitted.
 */
export type EmailNotificationPreference = "all" | "completion_only" | "none";

/**
 * When WhatsApp notifications are sent to recipients (only to those with a phone).
 * Defaults to `none` when omitted.
 */
export type WhatsappNotificationPreference = "all" | "completion_only" | "none";

/** Type of an interactive form field. */
export type FieldType =
	| "text"
	| "textarea"
	| "email"
	| "number"
	| "date"
	| "checkbox"
	| "radio"
	| "dropdown"
	| "image"
	| "stamp"
	| "signature";

/** Per-recipient signing status. */
export type RecipientStatus =
	| "pending"
	| "signed"
	| "approved"
	| "rejected"
	| "expired";

/** Lifecycle status of a template. */
export type TemplateStatus = "active" | "archived";

/** Type of a credit ledger transaction. */
export type CreditTransactionType = "consume" | "add" | "refund";

/** Origin of a credit transaction. */
export type CreditTransactionSource = "api" | "billing" | "dashboard";

/** Font family for text field rendering in the final PDF. */
export type FieldFontFamily = "sans-serif" | "serif" | "monospace";

/** Font weight for text field rendering. */
export type FieldFontWeight = "normal" | "bold";

/** Font style for text field rendering. */
export type FieldFontStyle = "normal" | "italic";

/** Layout strategy for a radio group's options. */
export type RadioLayout = "AUTO" | "MANUAL";

/** Stacking direction for an `AUTO`-layout radio group. */
export type RadioDirection = "VERTICAL" | "HORIZONTAL";

/** Whether a text-based signature is placed above or below the found text. */
export type TextPlacementPosition = "above" | "below";
