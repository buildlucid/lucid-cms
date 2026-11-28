import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	checkHasMediaStorage: vi.fn(),
	processImage: vi.fn(),
}));

vi.mock("../media/checks/check-has-media-storage.js", () => ({
	default: mocks.checkHasMediaStorage,
}));

vi.mock("../processed-images/process-image.js", () => ({
	default: mocks.processImage,
}));

import streamMedia from "./stream-media.js";

describe("cdn stream media", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	it("passes preset rotation and the original's etag to the processor", async () => {
		const stream = vi.fn().mockResolvedValue({
			error: undefined,
			data: undefined,
		});
		const getMeta = vi.fn().mockResolvedValue({
			error: undefined,
			data: { mimeType: "image/png", etag: "source-etag" },
		});
		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: { stream, getMeta },
		});
		mocks.processImage.mockResolvedValueOnce({
			error: undefined,
			data: {
				key: "processed",
				contentLength: 3,
				contentType: "image/webp",
				body: new Uint8Array([1, 2, 3]),
			},
		});

		await streamMedia(
			{
				config: {
					media: {
						images: {
							presets: {
								portrait: {
									format: "webp",
									rotate: 90,
								},
							},
							allowFormatQuery: false,
						},
					},
				},
			} as never,
			{
				key: "123e4567e89b12d3a456426614174000",
				adapterKey: "file-system",
				mimeType: "image/png",
				focalPoint: { x: 0.25, y: 0.75 },
				query: { preset: "portrait" },
				accept: undefined,
			},
		);

		expect(stream).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({
				key: "processed/123e4567e89b12d3a456426614174000/q80-r90-p2500x7500-fwebp",
			}),
		);
		expect(mocks.processImage).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({
				sourceEtag: "source-etag",
				focalPoint: { x: 0.25, y: 0.75 },
				options: expect.objectContaining({ rotate: 90 }),
			}),
		);
	});

	it("reports an original the processor sends in place of the variant", async () => {
		const key = "123e4567e89b12d3a456426614174000";
		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: {
				stream: vi.fn().mockResolvedValue({ error: { status: 404 } }),
				getMeta: vi.fn().mockResolvedValue({
					error: undefined,
					data: { mimeType: "image/png", etag: "source-etag" },
				}),
			},
		});
		//* processing failed, so the processor fell back to the original's key
		mocks.processImage.mockResolvedValueOnce({
			error: undefined,
			data: {
				key,
				contentLength: 3,
				contentType: "image/png",
				body: new Uint8Array([1, 2, 3]),
			},
		});

		const response = await streamMedia(
			{
				config: {
					media: {
						images: {
							presets: { thumb: { width: 100 } },
							allowFormatQuery: false,
						},
					},
				},
			} as never,
			{
				key,
				adapterKey: "file-system",
				mimeType: "image/png",
				focalPoint: null,
				query: { preset: "thumb" },
				accept: undefined,
			},
		);

		expect(response.data?.servedOriginal).toBe(true);
	});
});
