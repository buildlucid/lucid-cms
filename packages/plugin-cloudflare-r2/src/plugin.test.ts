/// <reference types="@cloudflare/workers-types" />

import { createTranslator } from "@lucidcms/core";
import { describe, expect, test } from "vitest";
import { ADAPTER_KEY, DEFAULT_MAX_UPLOAD_SIZE } from "./constants.js";
import plugin from "./plugin.js";

type PluginDraft = {
	translations: {
		sources: Array<string | URL>;
	};
	media: Record<string, unknown>;
	http: {
		routes: unknown[];
	};
};

const buildDraft = (): PluginDraft => ({
	translations: {
		sources: [],
	},
	media: {},
	http: {
		routes: [],
	},
});

const buildConfig = (
	limits: { uploadBytes: number; uploadBytesByType?: { video: number } },
	storageAdapters: Array<{ key: string; types?: string[] }> = [
		{ key: ADAPTER_KEY },
	],
) =>
	({
		media: {
			storageAdapters,
			limits: { uploadBytesByType: {}, ...limits },
		},
	}) as never;

const translate = createTranslator({
	store: {
		defaultLocale: "en",
		bundles: {},
		resolve: ({ key }) => key,
		lookup: () => undefined,
		scopeBundles: () => ({}),
		copy: (value) => {
			if (value === undefined || typeof value === "string") return value;
			return value.type === "lucid.literal" ? value.value : value.key;
		},
		admin: () => ({}),
	},
	locale: "en",
});

describe("Cloudflare R2 plugin", () => {
	test("requires the Cloudflare runtime", () => {
		const cloudflareR2Plugin = plugin({
			binding: "MEDIA_BUCKET",
		});

		expect(() =>
			cloudflareR2Plugin.checkCompatibility?.({
				runtimeContext: {
					runtime: "node",
				} as never,
				config: buildConfig({ uploadBytes: 16 * 1024 * 1024 }),
				translate,
			}),
		).toThrow(/Cloudflare runtime adapter/);
	});

	test("enforces a binding upload limit when http fallback is disabled", () => {
		const cloudflareR2Plugin = plugin({
			binding: "MEDIA_BUCKET",
		});

		expect(() =>
			cloudflareR2Plugin.checkCompatibility?.({
				runtimeContext: {
					runtime: "cloudflare",
				} as never,
				config: buildConfig({ uploadBytes: DEFAULT_MAX_UPLOAD_SIZE + 1 }),
				translate,
			}),
		).toThrow(/http fallback/);
	});

	test("checks only the upload limits of the types stored in R2", () => {
		const cloudflareR2Plugin = plugin({
			binding: "MEDIA_BUCKET",
		});
		const check = (
			storageAdapters?: Array<{ key: string; types?: string[] }>,
		) =>
			cloudflareR2Plugin.checkCompatibility?.({
				runtimeContext: {
					runtime: "cloudflare",
				} as never,
				config: buildConfig(
					{
						uploadBytes: DEFAULT_MAX_UPLOAD_SIZE,
						uploadBytesByType: { video: DEFAULT_MAX_UPLOAD_SIZE * 50 },
					},
					storageAdapters,
				),
				translate,
			});

		expect(() => check()).toThrow(/limit for video/);
		expect(() =>
			check([{ key: "video", types: ["video"] }, { key: ADAPTER_KEY }]),
		).not.toThrow();
	});

	test("returns signed Lucid upload URLs when using binding-only mode", async () => {
		const cloudflareR2Plugin = plugin({
			binding: "MEDIA_BUCKET",
		});
		const defaults = cloudflareR2Plugin.defaults;
		if (!defaults || typeof defaults === "function") {
			throw new Error("R2 plugin did not provide adapter defaults.");
		}
		const adapter = defaults.media?.storageAdapters?.[0];
		if (
			!adapter ||
			adapter instanceof Promise ||
			typeof adapter === "function"
		) {
			throw new Error("R2 plugin did not register a storage adapter.");
		}

		const result = await adapter.createUploadSession({} as never, {
			key: "test.png",
			host: "https://example.com",
			secretKey: "a".repeat(64),
			fileName: "test.png",
			mimeType: "image/png",
			extension: "png",
			size: 1024,
		});

		expect(result.key).toBe("test.png");
		expect(result.protocol).toBe("http");
		if (result.protocol !== "http") return;
		expect(result.request.url).toContain("/api/v1/media/r2/storage/upload?");
		expect(result.request.url).toContain("extension=png");
		expect(result.request.url).toContain("size=1024");
	});

	test("registers plugin-owned storage routes in binding-only mode", () => {
		const cloudflareR2Plugin = plugin({
			binding: "MEDIA_BUCKET",
		});
		const draft = buildDraft();

		cloudflareR2Plugin.configure?.(draft as never);

		expect(draft.http.routes).toHaveLength(2);
	});

	test("does not register storage routes when http fallback is enabled", () => {
		const cloudflareR2Plugin = plugin({
			binding: "MEDIA_BUCKET",
			http: {
				endpoint: "https://example.com",
				bucket: "media",
				clientOptions: {
					accessKeyId: "key",
					secretAccessKey: "secret",
				},
			},
		});
		const draft = buildDraft();

		cloudflareR2Plugin.configure?.(draft as never);

		expect(draft.http.routes).toHaveLength(0);
	});
});
