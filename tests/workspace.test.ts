import { expect, test } from "bun:test";
import { PermissionError, RateLimitError, ServerError, SignSecureClient, TimeoutError } from "../src/index";

const workspace = "X-SignSecure-Workspace-Id";
const baseUrl = "https://api.example.test/api/v1";

test("only GET requests retry, and only authenticated requests select a workspace", async () => {
	const requests: Request[] = [];
	const client = new SignSecureClient({
		apiKey: "test",
		baseUrl,
		workspaceId: "slug:acme",
		maxRetries: 1,
		defaultHeaders: { [workspace.toLowerCase()]: "old", "x-api-key": "old" },
		fetch: (async (url, init) => {
			requests.push(new Request(url, init));
			if (requests.length === 4) {
				return Response.json({ message: "API key usage limit exceeded" }, { status: 403 });
			}
			return Response.json({}, { status: requests.length === 2 ? 200 : 503 });
		}) as typeof fetch,
	});

	await client.health.check();
	await expect(
		client.templates.createEnvelope("tpl", { title: "Offer", recipientMapping: [] }),
	).rejects.toBeInstanceOf(ServerError);
	await expect(client.health.info()).rejects.toBeInstanceOf(RateLimitError);

	expect(requests).toHaveLength(4);
	for (const health of requests.slice(0, 2)) {
		expect(health.url).toBe(baseUrl + "/health");
		expect(health.headers.has(workspace)).toBeFalse();
		expect(health.headers.has("Authorization")).toBeFalse();
		expect(health.headers.has("X-API-Key")).toBeFalse();
	}
	const post = requests[2]!;
	expect(post.method).toBe("POST");
	expect(post.url).toBe(baseUrl + "/templates/tpl/documents");
	expect(post.headers.get(workspace)).toBe("slug:acme");
	expect(post.headers.get("Authorization")).toBe("Bearer test");
});

test("preserves custom header support without exposing it on a storage upload", async () => {
	const requests: Request[] = [];
	const storage = "https://storage.example.test/upload";
	const client = new SignSecureClient({
		apiKey: "test",
		baseUrl,
		defaultHeaders: { [workspace.toLowerCase()]: "personal" },
		fetch: (async (url, init) => {
			requests.push(new Request(url, init));
			return String(url) === storage
				? new Response(null, { status: 204 })
				: Response.json({ id: "draft", upload: { url: storage, fields: { key: "draft.pdf" } } });
		}) as typeof fetch,
	});

	await client.envelopes.createAndUpload(new Uint8Array([1]), { fileName: "offer.pdf" });
	expect(requests).toHaveLength(2);
	expect(requests[0]!.headers.get(workspace)).toBe("personal");
	expect(requests[1]!.url).toBe(storage);
	expect(requests[1]!.headers.has(workspace)).toBeFalse();
	expect(requests[1]!.headers.has("Authorization")).toBeFalse();
	expect(requests[1]!.redirect).toBe("manual");
	expect(Array.from((await requests[1]!.formData()).keys())).toEqual(["key", "file"]);
});

test("template uploads honor the client timeout and never repeat a POST", async () => {
	const storage = "https://storage.example.test/upload";
	const urls: string[] = [];
	const client = new SignSecureClient({
		apiKey: "test",
		baseUrl,
		timeout: 30,
		fetch: (async (url, init) => {
			urls.push(String(url));
			if (String(url) !== storage) {
				return Response.json({ id: "tpl_123", upload: { url: storage, fields: {} } });
			}
			return new Promise<Response>((_, reject) => {
				init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason));
			});
		}) as typeof fetch,
	});
	const upload = client.templates.createAndUpload(new Uint8Array([1]), { name: "Offer", fileName: "offer.pdf" });
	await expect(upload).rejects.toBeInstanceOf(TimeoutError);
	await expect(upload).rejects.toThrow("template tpl_123");
	expect(urls).toEqual([baseUrl + "/templates", storage]);
});

test("GET retries 429 and treats a malformed 403 body as a permanent denial", async () => {
	let attempts = 0;
	const client = new SignSecureClient({
		apiKey: "test",
		baseUrl,
		fetch: (async () => Response.json(null, { status: ++attempts === 1 ? 429 : 403 })) as typeof fetch,
	});
	await expect(client.health.info()).rejects.toBeInstanceOf(PermissionError);
	expect(attempts).toBe(2);
});

test("the timeout covers a stalled response body and does not replay the write", async () => {
	let attempts = 0;
	const client = new SignSecureClient({
		apiKey: "test",
		baseUrl,
		timeout: 30,
		fetch: (async (_url, init) => {
			attempts++;
			const body = new ReadableStream({
				start(controller) {
					init!.signal!.addEventListener("abort", () => controller.error(init!.signal!.reason));
				},
			});
			return new Response(body);
		}) as typeof fetch,
	});
	await expect(client.envelopes.send("draft")).rejects.toBeInstanceOf(TimeoutError);
	expect(attempts).toBe(1);
});

test("rejects empty and invalid workspace selectors", () => {
	for (const workspaceId of ["", " ", "slug:", "a\r\nb", "a,b"]) {
		expect(() => new SignSecureClient({ apiKey: "test", workspaceId })).toThrow();
	}
});
