/**
 * Error handling — branching on the typed error hierarchy.
 *
 * Run with: `SIGNSECURE_API_KEY=signsecure_... npx tsx examples/error-handling.ts`
 */
import {
  SignSecureClient,
  SignSecureError,
  ApiError,
  ValidationError,
  AuthenticationError,
  PermissionError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServerError,
  NetworkError,
  TimeoutError,
} from "@signsecure/sign-pad";

async function main(): Promise<void> {
  const client = new SignSecureClient();

  try {
    // Intentionally invalid: missing the required `fileName`.
    await client.envelopes.create({ fileName: "" });
  } catch (err) {
    if (err instanceof ValidationError) {
      console.error("Validation failed:", err.message);
      console.error("Field errors:", err.fieldErrors());
    } else if (err instanceof AuthenticationError) {
      console.error("Authentication failed — check your API key.");
    } else if (err instanceof PermissionError) {
      console.error("Permission denied:", err.message);
    } else if (err instanceof NotFoundError) {
      console.error("Resource not found:", err.message);
    } else if (err instanceof ConflictError) {
      console.error("Conflict:", err.message);
    } else if (err instanceof RateLimitError) {
      if (err.statusCode === 403) {
        console.error("API key quota exhausted. Check the key's usage limit.");
      } else if (err.retryAfter !== undefined) {
        console.error(`Rate limited. Wait ${err.retryAfter}s.`);
      } else {
        console.error("Rate limited. Back off before trying again.");
      }
    } else if (err instanceof ServerError) {
      console.error(`Server error (${err.statusCode}); requestId=${err.requestId}`);
    } else if (err instanceof TimeoutError) {
      console.error("Request timed out.");
    } else if (err instanceof NetworkError) {
      console.error("Network failure:", err.message);
    } else if (err instanceof ApiError) {
      console.error(`Unexpected API error ${err.statusCode} (${err.code}): ${err.message}`);
    } else if (err instanceof SignSecureError) {
      console.error("SDK error:", err.message);
    } else {
      throw err; // not from the SDK
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
