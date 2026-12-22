/**
 * Pagination — one page at a time, and auto-paging over every item.
 *
 * Run with: `SIGNSECURE_API_KEY=signsecure_... npx tsx examples/pagination.ts`
 */
import { SignSecureClient } from "@signsecure/sign-pad";

async function main(): Promise<void> {
  const client = new SignSecureClient();

  // --- Manual paging: fetch one page, then advance explicitly. ---
  let page = await client.envelopes.list({ limit: 25, status: "pending" });
  console.log(`Page ${page.pageInfo.page} of ${page.pageInfo.totalPages}`);
  for (const envelope of page.items) {
    console.log("  ", envelope.id, envelope.title);
  }

  const next = await page.getNextPage();
  if (next) {
    console.log(`Fetched next page: ${next.pageInfo.page}`);
  }

  // --- Auto-paging: iterate every envelope across all pages. ---
  let count = 0;
  for await (const envelope of await client.envelopes.list({ status: "completed" })) {
    count++;
    if (count <= 5) console.log("completed:", envelope.id);
  }
  console.log(`Total completed envelopes: ${count}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
