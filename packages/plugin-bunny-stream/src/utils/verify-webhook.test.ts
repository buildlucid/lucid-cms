import crypto from "node:crypto";
import { expect, test } from "vitest";
import verifyWebhook from "./verify-webhook.js";

const body = JSON.stringify({ VideoLibraryId: 1, VideoGuid: "abc", Status: 3 });
const sign = (value: string) =>
	crypto.createHmac("sha256", "read-only").update(value).digest("hex");
const verify = (props: {
	body: string;
	signature: string | undefined;
	version?: string;
}) =>
	verifyWebhook({
		body: new TextEncoder().encode(props.body),
		signature: props.signature,
		version: props.version ?? "v1",
		algorithm: "hmac-sha256",
		readOnlyApiKey: "read-only",
	});

test("accepts only the v1 signature of the exact body", () => {
	expect(verify({ body, signature: sign(body) })).toBe(true);
	expect(
		verify({ body: body.replace("abc", "xyz"), signature: sign(body) }),
	).toBe(false);
	expect(verify({ body, signature: sign(body), version: "v2" })).toBe(false);
	expect(verify({ body, signature: undefined })).toBe(false);
});

test("refuses signatures that aren't 64 hex characters, without throwing", () => {
	expect(verify({ body, signature: "é".repeat(64) })).toBe(false);
	expect(verify({ body, signature: "bad" })).toBe(false);
});
