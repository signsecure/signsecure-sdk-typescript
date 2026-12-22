/**
 * Full signing workflow — create, upload a PDF, add recipients, add fields,
 * send for signing, and poll status until completion.
 *
 * Set SIGNSECURE_API_KEY and SIGNER_EMAIL. Run `npx tsx examples/full-signing-workflow.ts ./contract.pdf`
 */
import { readFile, writeFile } from "node:fs/promises";
import { SignSecureClient } from "@signsecure/sign-pad";

async function main(): Promise<void> {
  const pdfPath = process.argv[2] ?? "./contract.pdf";
  const email = process.env.SIGNER_EMAIL?.trim();
  if (!email) throw new Error("Set SIGNER_EMAIL to a test address you control");
  const client = new SignSecureClient();

  // 1. Create the envelope and upload the PDF in one step.
  const pdf = await readFile(pdfPath);
  const envelope = await client.envelopes.createAndUpload(pdf, {
    fileName: "contract.pdf",
    title: "Service Agreement",
    workflow: { mode: "sequential", emailNotifications: "all" },
  });
  console.log("Created envelope:", envelope.id);

  // 2. Add recipients.
  const added = await client.recipients.add(envelope.id, {
    recipients: [
      { name: "Jane Doe", email, role: "signer", order: 1 },
    ],
  });

  // 3. Add a signature field on page 1.
  const signer = added.recipients.find((person) => person.role === "signer");
  if (!signer) throw new Error("Missing signer");
  await client.formFields.save(envelope.id, {
    fields: [
      {
        recipientId: signer.id,
        type: "signature",
        fieldKey: "signer_signature",
        pageNumber: 1,
        x: 100,
        y: 500,
        width: 200,
        height: 50,
      },
    ],
  });

  // 4. Keep signing and storage URLs private.
  const sent = await client.envelopes.send(envelope.id);
  console.log("Sent with status", sent.status);

  // 5. A webhook can resume the workflow if signing takes longer.
  for (let attempt = 0; attempt < 10; attempt++) {
    const progress = await client.envelopes.getStatus(envelope.id);
    console.log(progress.status, progress.percentage);
    if (progress.status === "completed") {
      const values = await client.formFields.getValues(envelope.id);
      console.log("Filled fields", values.total);
      const download = await client.envelopes.getDownloadUrl(envelope.id);
      const file = await fetch(download.url);
      if (!file.ok) throw new Error("PDF download failed");
      await writeFile("signed.pdf", new Uint8Array(await file.arrayBuffer()), { flag: "wx" });
      return;
    }
    if (["rejected", "expired", "failed"].includes(progress.status)) return;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  console.log("Still processing. Check again later using the same ID.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
