import crypto from "node:crypto";
import type { MediaDeliveryFile, ServiceContext } from "@lucidcms/core/types";
import { afterEach, describe, expect, test, vi } from "vitest";
import bunnyStreamStorageAdapter from "./adapter.js";
import type { PluginOptions } from "./types.js";

const options: PluginOptions = {
	libraryId: "123",
	apiKey: "library-key",
	cdnHostname: "vz-test.b-cdn.net",
	tokenAuthKey: "token-key",
};

const context = {} as ServiceContext;

const video = {
	guid: "video-id",
	status: 4,
	width: 1920,
	height: 1080,
	length: 12,
	storageSize: 999,
	availableResolutions: "360p,1080p,720p,1440p",
	hasMP4Fallback: true,
	hasOriginal: false,
	metaTags: [
		{ property: "lucid-size", value: "42" },
		{ property: "lucid-mime-type", value: "video/mp4" },
	],
};

const file = (data: Partial<MediaDeliveryFile> = {}): MediaDeliveryFile => ({
	uid: "uid",
	key: "video-id",
	fileName: "clip.mp4",
	type: "video",
	mimeType: "video/mp4",
	extension: "mp4",
	width: 1920,
	height: 1080,
	duration: 12,
	focalPoint: null,
	hdr: null,
	public: true,
	storage: {
		adapterKey: "bunny-stream",
		adapterData: {
			resolutions: [1440, 1080, 720, 360],
			mp4: true,
			original: false,
		},
	},
	...data,
});

const create = (overrides: Partial<PluginOptions> = {}) =>
	bunnyStreamStorageAdapter({
		...options,
		...overrides,
	});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe("uploads", () => {
	test("creates and tags the video, then signs a TUS upload for it", async () => {
		vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(Response.json({ guid: "video-id" }))
			.mockResolvedValueOnce(Response.json({ success: true }));
		vi.stubGlobal("fetch", fetch);

		const session = await create().createUploadSession({} as never, {
			key: "lucid-key",
			url: "https://cms.example.com",
			signingKey: "secret",
			fileName: "clip.mp4",
			mimeType: "video/mp4",
			size: 42,
		});

		const expires = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
		expect(session).toMatchObject({
			protocol: "tus",
			key: "video-id",
			endpoint: "https://video.bunnycdn.com/tusupload",
			headers: {
				AuthorizationSignature: crypto
					.createHash("sha256")
					.update(`123library-key${expires}video-id`)
					.digest("hex"),
				AuthorizationExpire: String(expires),
				VideoId: "video-id",
				LibraryId: "123",
			},
		});
		expect(JSON.parse(fetch.mock.calls[1]?.[1].body)).toEqual({
			metaTags: [
				{ property: "lucid-size", value: "42" },
				{ property: "lucid-mime-type", value: "video/mp4" },
			],
		});
	});
});

describe("metadata", () => {
	test.each([
		{ status: 3, expected: "processing" },
		{ status: 4, expected: "ready" },
		{ status: 8, expected: "ready" },
		{ status: 5, expected: "failed" },
	])(
		"reads Bunny status $status as $expected",
		async ({ status, expected }) => {
			vi.stubGlobal(
				"fetch",
				vi.fn().mockResolvedValue(Response.json({ ...video, status })),
			);

			const meta = await create().getMeta({} as never, { key: "video-id" });

			expect(meta).toMatchObject({
				status: expected,
				size: 42,
				mimeType: "video/mp4",
				duration: 12,
				adapterData: { resolutions: [1440, 1080, 720, 360], mp4: true },
			});
		},
	);
});

describe("delivery", () => {
	test("sends every source through Lucid, which signs it", () => {
		for (const visible of [true, false]) {
			const resolved = create().delivery?.resolveVideo?.(context, {
				url: "",
				file: file({ public: visible }),
			});

			expect(resolved?.sources).toEqual([
				{
					source: "hls",
					mimeType: "application/vnd.apple.mpegurl",
					kind: "hls",
				},
				{ source: "mp4-1080", mimeType: "video/mp4", kind: "progressive" },
				{ source: "mp4-720", mimeType: "video/mp4", kind: "progressive" },
				{ source: "mp4-360", mimeType: "video/mp4", kind: "progressive" },
			]);
		}
	});

	test("redirects named sources to signed CDN URLs and refuses unknown ones", async () => {
		const redirect = create().delivery?.redirect;

		expect(
			await redirect?.(context, { url: "", file: file(), source: "hls" }),
		).toMatch(
			/^https:\/\/vz-test\.b-cdn\.net\/bcdn_token=HS256-.+&token_path=%2Fvideo-id%2F&expires=\d+\/video-id\/playlist\.m3u8$/,
		);
		expect(
			await redirect?.(context, { url: "", file: file(), source: "mp4-720" }),
		).toMatch(/\/video-id\/play_720p\.mp4\?token=HS256-.+&expires=\d+$/);
		expect(
			await redirect?.(context, { url: "", file: file(), source: "mp4-1440" }),
		).toBeNull();
		expect(
			await redirect?.(context, { url: "", file: file(), source: "other" }),
		).toBeNull();
		//* the file itself is its largest MP4 when originals aren't exposed, and never its playlist
		expect(await redirect?.(context, { url: "", file: file() })).toMatch(
			/\/video-id\/play_1080p\.mp4\?token=/,
		);
		const streamOnly = file({
			storage: {
				adapterKey: "bunny-stream",
				adapterData: { resolutions: [1080], mp4: false, original: false },
			},
		});
		expect(await redirect?.(context, { url: "", file: streamOnly })).toBeNull();
	});
});
