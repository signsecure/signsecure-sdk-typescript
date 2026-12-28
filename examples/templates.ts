/**
 * Templates — create a reusable template with fields, then spin up envelopes
 * from it by mapping template recipients to real people.
 *
 * Run with: `SIGNSECURE_API_KEY=signsecure_... npx tsx examples/templates.ts ./nda.pdf`
 */
import { readFile } from "node:fs/promises";
import { type SignaturePlacement, SignSecureClient } from "@signsecure/sign-pad";

// Where each signature goes, in PDF points from the top left of page 1.
const signAt = (x: number): SignaturePlacement => ({
  type: "coordinates",
  positions: [{ pageNumber: 1, x, y: 600, width: 200, height: 56 }],
});

async function main(): Promise<void> {
  const pdfPath = process.argv[2] ?? "./nda.pdf";
  const client = new SignSecureClient();

  // 1. Create the template and upload its PDF in one step. Recipient `id`s here
  //    are placeholders you later map to real people (see step 3).
  const pdf = await readFile(pdfPath);
  const template = await client.templates.createAndUpload(pdf, {
    name: "Mutual NDA",
    fileName: "nda.pdf",
    description: "Standard two-party non-disclosure agreement.",
    recipients: [
      { id: "party_a", name: "Party A", email: "placeholder-a@example.com", role: "signer", order: 1, signaturePlacement: signAt(48) },
      { id: "party_b", name: "Party B", email: "placeholder-b@example.com", role: "signer", order: 2, signaturePlacement: signAt(320) },
    ],
    workflow: { mode: "sequential" },
  });
  console.log("Created template:", template.id);

  // 2. List active templates, most-used first.
  const page = await client.templates.list({ status: "active", sortBy: "usageCount", sortOrder: "desc" });
  for (const t of page.items) {
    console.log(`- ${t.id} "${t.name}" (used ${t.usageCount}x)`);
  }

  // 3. Create an envelope from the template, mapping placeholders to real people.
  const created = await client.templates.createEnvelope(template.id, {
    title: "NDA — Acme × Globex",
    recipientMapping: [
      { templateRecipientId: "party_a", name: "Alice (Acme)", email: "alice@acme.com" },
      { templateRecipientId: "party_b", name: "Bob (Globex)", email: "bob@globex.com" },
    ],
  });
  console.log("Created envelope from template:", created.envelopeId);

  // 4. Send it for signing.
  const sent = await client.envelopes.send(created.envelopeId);
  console.log("Envelope status:", sent.status);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
