/** Validate and encode one untrusted URL path segment. */
export function encodePathSegment(value: string, name = "id"): string {
	if (typeof value !== "string") {
		throw new TypeError(`${name} must be a string`);
	}
	if (!value.trim() || value === "." || value === ".." || /[\u0000-\u001f\u007f]/.test(value)) {
		throw new TypeError(`${name} must be non-empty, non-dot, and contain no control characters`);
	}
	return encodeURIComponent(value);
}
