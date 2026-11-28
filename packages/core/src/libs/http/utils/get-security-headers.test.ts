import { expect, test } from "vitest";
import type { CdnAdapterInstance } from "../../cdn/types.js";
import getSecurityHeaders from "./get-security-headers.js";

const cdn: CdnAdapterInstance = {
	type: "cdn-adapter",
	key: "cdn",
	url: "https://media.example.com",
	cache: { headers: () => ({}), purge: async () => {} },
};

test("allows the CDN's origin wherever the policy restricts media, leaving the config as written", () => {
	const configured = {
		contentSecurityPolicy: {
			defaultSrc: ["'self'"],
			imgSrc: ["'self'", "data:"],
		},
	};

	expect(getSecurityHeaders(configured, cdn).contentSecurityPolicy).toEqual({
		defaultSrc: ["'self'"],
		imgSrc: ["'self'", "data:", "https://media.example.com"],
		mediaSrc: ["'self'", "https://media.example.com"],
		connectSrc: ["'self'", "https://media.example.com"],
	});
	expect(configured.contentSecurityPolicy).toEqual({
		defaultSrc: ["'self'"],
		imgSrc: ["'self'", "data:"],
	});
	expect(getSecurityHeaders(configured, null)).toEqual({
		...configured,
		crossOriginResourcePolicy: false,
	});
});
