import { describe, expect, test } from "bun:test";
import { SignSecureClient } from "../src/index";

describe("template client", () => {
	test("uses the canonical document route and forwards prefill values", async () => {
		const requests: { url: string; body: unknown }[] = [];
		const client = new SignSecureClient({
			apiKey: "test-key",
			baseUrl: "https://api.example.com/api/v1",
			fetch: (async (url, init) => {
				requests.push({
					url: String(url),
					body: JSON.parse(String(init?.body)),
				});
				return Response.json({ envelopeId: "doc", status: "draft" });
			}) as typeof fetch,
		});
		const body = {
			title: "Contract",
			recipientMapping: [
				{
					templateRecipientId: "customer",
					name: "Jane",
					email: "jane@example.com",
				},
			],
			prefillValues: [
				{ fieldId: "company", fieldKey: "company", value: "Example" },
			],
		};
		expect(
			(await client.templates.createEnvelope("template/id", body)).envelopeId,
		).toBe("doc");
		expect(requests).toEqual([
			{
				url: "https://api.example.com/api/v1/templates/template%2Fid/documents",
				body,
			},
		]);
	});
});
