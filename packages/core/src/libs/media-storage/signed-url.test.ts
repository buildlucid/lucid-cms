import { describe, expect, test } from "vitest";
import { createSignedMediaUrl, validateSignedMediaUrl } from "./signed-url.js";

const UPLOAD_PATH = "filesystem/upload";
const DOWNLOAD_PATH = "filesystem/download";

describe("signed media URLs", () => {
	test("scopes tokens to the requested path", () => {
		const url = new URL(
			createSignedMediaUrl({
				url: "https://example.com",
				path: UPLOAD_PATH,
				key: "public/test.png",
				signingKey: "a".repeat(64),
			}),
		);

		expect(
			validateSignedMediaUrl({
				path: UPLOAD_PATH,
				key: url.searchParams.get("key") ?? "",
				token: url.searchParams.get("token") ?? "",
				timestamp: url.searchParams.get("timestamp") ?? "",
				signingKey: "a".repeat(64),
			}),
		).toBe(true);

		expect(
			validateSignedMediaUrl({
				path: DOWNLOAD_PATH,
				key: url.searchParams.get("key") ?? "",
				token: url.searchParams.get("token") ?? "",
				timestamp: url.searchParams.get("timestamp") ?? "",
				signingKey: "a".repeat(64),
			}),
		).toBe(false);
	});
});
