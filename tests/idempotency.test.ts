import { expect, test } from "bun:test";
import { ConflictError, SignSecureClient, SignSecureError } from "../src/index";

const baseUrl = "https://api.example.test/api/v1";
const storage = "https://storage.example.test/upload";

function recording(
	answer: (request: Request) => Response,
	defaultHeaders?: Record<string, string>,
) {
	const requests: Request[] = [];
	const client = new SignSecureClient({
		apiKey: "test",
		baseUrl,
		workspaceId: "slug:acme",
		maxRetries: 0,
		defaultHeaders,
		fetch: (async (url, init) => {
			const request = new Request(url, init);
			requests.push(request);
			return answer(request);
		}) as typeof fetch,
	});
	return { client, requests };
}

test("the key goes with POST requests only and leaves the first client alone", async () => {
	const { client, requests } = recording(() => Response.json({}), {
		"idempotency-key": "old",
	});
	const once = client.withIdempotencyKey("order-1042-send");
	await once.envelopes.send("env");
	await once.envelopes.update("env", { title: "New" });
	await once.envelopes.get("env");
	await client.envelopes.send("env");

	expect(
		requests.map((r) => [r.method, r.headers.get("Idempotency-Key")]),
	).toEqual([
		["POST", "order-1042-send"],
		["PATCH", "old"],
		["GET", "old"],
		["POST", "old"],
	]);
	expect(requests[0]!.headers.get("Authorization")).toBe("Bearer test");
	expect(requests[0]!.headers.get("X-SignSecure-Workspace-Id")).toBe(
		"slug:acme",
	);
	expect(once.config.maxRetries).toBe(0);
});

test("the key is never sent to storage", async () => {
	const { client, requests } = recording((request) =>
		request.url === storage
			? new Response(null, { status: 204 })
			: Response.json({ id: "draft", upload: { url: storage, fields: {} } }),
	);
	await client
		.withIdempotencyKey("create-1")
		.envelopes.createAndUpload(new Uint8Array([1]), { fileName: "offer.pdf" });
	expect(requests.map((r) => r.headers.get("Idempotency-Key"))).toEqual([
		"create-1",
		null,
	]);
});

test("a write is still sent once, and a key in use is a conflict", async () => {
	const { client, requests } = recording(() =>
		Response.json(
			{ code: "IDEMPOTENCY_IN_PROGRESS", message: "Still running" },
			{ status: 409 },
		),
	);
	const failure = await client
		.withIdempotencyKey("k")
		.envelopes.send("env")
		.catch((error) => error);
	expect(failure).toBeInstanceOf(ConflictError);
	expect(failure.code).toBe("IDEMPOTENCY_IN_PROGRESS");
	expect(requests).toHaveLength(1);
});

test("refuses a key the API would refuse", () => {
	const { client } = recording(() => Response.json({}));
	for (const key of ["", " ", "a b", "a\r\nb", "caf\u00e9", "x".repeat(256)]) {
		expect(() => client.withIdempotencyKey(key)).toThrow(SignSecureError);
	}
	expect(() => client.withIdempotencyKey("x".repeat(255))).not.toThrow();
});

test("sends and reads the methods a signer can choose from", async () => {
	const methods = ["aadhaar_otp", "aadhaar_biometric"] as const;
	const { client, requests } = recording(() =>
		Response.json({
			message: "ok",
			recipients: [
				{ id: "r", signatureMethod: "all", signatureMethods: methods },
			],
		}),
	);
	const added = await client.recipients.add("env", {
		recipients: [
			{
				name: "Asha",
				email: "asha@example.com",
				signatureMethod: "all",
				signatureMethods: [...methods],
			},
		],
	});
	expect((await requests[0]!.json()).recipients[0].signatureMethods).toEqual([
		...methods,
	]);
	expect(added.recipients[0]!.signatureMethods).toEqual([...methods]);
});
