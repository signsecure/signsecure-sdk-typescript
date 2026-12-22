/**
 * Quickstart — construct a client and make your first calls in 60 seconds.
 *
 * Run with: `SIGNSECURE_API_KEY=signsecure_... npx tsx examples/quickstart.ts`
 */
import { SignSecureClient, VERSION } from "@signsecure/sign-pad";

async function main(): Promise<void> {
  console.log(`Using @signsecure/sign-pad v${VERSION}`);

  // apiKey falls back to the SIGNSECURE_API_KEY environment variable.
  const client = new SignSecureClient({
    // baseUrl: "http://localhost:3000/api/v1", // for local development
  });

  // Health check requires no authentication.
  const health = await client.health.check();
  console.log("API status:", health.status);

  // Check your remaining credit balance (authenticated).
  const balance = await client.credits.getBalance();
  console.log("Credit balance:", balance.balance);

  // List the 10 most recent envelopes.
  const page = await client.envelopes.list({ limit: 10 });
  console.log(`Showing ${page.items.length} of ${page.pageInfo.total} envelopes:`);
  for (const envelope of page.items) {
    console.log(`- ${envelope.id} [${envelope.status}] ${envelope.title}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
