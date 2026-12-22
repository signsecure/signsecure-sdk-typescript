import { describe, expect, test } from "bun:test";
import { encodePathSegment } from "../src/path-segment.js";
import { SignSecureClient } from "../src/index.js";

describe("path segment security", () => {
	test("encodes reserved characters and rejects unsafe segments", () => {
		expect(encodePathSegment("a/b ?")).toBe("a%2Fb%20%3F");
		for (const value of ["", " \t", ".", "..", "a\rb", "a\nb", "a\0b"]) {
			expect(() => encodePathSegment(value)).toThrow();
		}
	});

	test("resource methods validate before making a request", async () => {
		let called = false;
		const client = new SignSecureClient({
			apiKey: "test",
			fetch: (async () => {
				called = true;
				return Response.json({});
			}) as typeof fetch,
		});
		expect(() => client.envelopes.get("..")).toThrow();
		expect(called).toBe(false);
	});
});
