import crypto from "node:crypto";
import { Readable } from "node:stream";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	checkHasMediaStorage: vi.fn(),
	optimizeImage: vi.fn(),
	getSingleCount: vi.fn(),
	checkCanStore: vi.fn(),
	adjustStorageUsage: vi.fn(),
	deleteFilesAfterCommit: vi.fn(),
	createIfMissing: vi.fn(),
	deleteSingle: vi.fn(),
	selectSingle: vi.fn(),
}));

vi.mock("../../libs/repositories/index.js", () => ({
	ProcessedImagesRepository: class {
		createIfMissing = mocks.createIfMissing;
		deleteSingle = mocks.deleteSingle;
		selectSingle = mocks.selectSingle;
	},
}));

vi.mock("./checks/check-can-store.js", () => ({
	default: mocks.checkCanStore,
}));

vi.mock("../media/adjust-storage-usage.js", () => ({
	default: mocks.adjustStorageUsage,
}));

vi.mock("../media/helpers/delete-files-after-commit.js", () => ({
	default: mocks.deleteFilesAfterCommit,
}));

vi.mock("../media/checks/check-has-media-storage.js", () => ({
	default: mocks.checkHasMediaStorage,
}));

vi.mock("./get-single-count.js", () => ({
	default: mocks.getSingleCount,
}));

vi.mock("./optimize-image.js", () => ({
	default: mocks.optimizeImage,
}));

import constants from "../../constants/constants.js";
import processImage from "./process-image.js";

const readStream = async (body: ReadableStream<Uint8Array>) => {
	const reader = body.getReader();
	const chunks: Uint8Array[] = [];

	while (true) {
		const result = await reader.read();
		if (result.done) break;
		chunks.push(result.value);
	}

	return new TextDecoder().decode(Buffer.concat(chunks));
};

describe("processImage", () => {
	test("keeps a readable fallback body when processing fails for web streams", async () => {
		const sourceBody = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new TextEncoder().encode("fallback-image"));
				controller.close();
			},
		});

		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: {
				stream: vi.fn().mockResolvedValue({
					error: undefined,
					data: {
						contentLength: 14,
						contentType: "image/jpeg",
						body: sourceBody,
					},
				}),
				upload: vi.fn(),
			},
		});

		mocks.optimizeImage.mockResolvedValueOnce({
			error: {
				type: "basic",
				message: "processing failed",
			},
			data: undefined,
		});

		mocks.getSingleCount.mockResolvedValueOnce({
			error: undefined,
			data: 0,
		});

		const response = await processImage(
			{
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: {
							cache: {
								enabled: false,
								maxVariantsPerFile: 10,
							},
						},
					},
				},
			} as never,
			{
				key: "media/original.jpg",
				processKey: "media/processed.webp",
				focalPoint: null,
				sourceEtag: null,
				options: {
					format: "webp",
				},
			},
		);

		expect(response.error).toBeUndefined();
		expect(response.data?.body).toBeInstanceOf(ReadableStream);
		expect(
			await readStream(response.data?.body as ReadableStream<Uint8Array>),
		).toBe("fallback-image");
	});

	test("sends the web stream original when processing cancels it partway", async () => {
		const sourceBody = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new TextEncoder().encode("fallback-"));
				controller.enqueue(new TextEncoder().encode("image"));
				controller.close();
			},
		});
		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: {
				stream: vi.fn().mockResolvedValue({
					error: undefined,
					data: {
						contentLength: 14,
						contentType: "image/jpeg",
						body: sourceBody,
					},
				}),
				upload: vi.fn(),
			},
		});
		//* like an adapter that stops reading once the input is over its size limit
		mocks.optimizeImage.mockImplementationOnce(async (_context, { stream }) => {
			const reader = stream.getReader();
			await reader.read();
			await reader.cancel();
			return { error: undefined, data: { processed: false } };
		});
		mocks.getSingleCount.mockResolvedValueOnce({ error: undefined, data: 0 });

		const response = await processImage(
			{
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: { cache: { enabled: false, maxVariantsPerFile: 10 } },
					},
				},
			} as never,
			{
				key: "media/original.jpg",
				processKey: "media/processed.webp",
				focalPoint: null,
				sourceEtag: null,
				options: { format: "webp" },
			},
		);

		expect(
			await readStream(response.data?.body as ReadableStream<Uint8Array>),
		).toBe("fallback-image");
	});

	test("reads a Node stream original again when processing fails", async () => {
		const original = () => Readable.from([Buffer.from("fallback-image")]);
		const stream = vi
			.fn()
			.mockResolvedValueOnce({
				error: undefined,
				data: {
					contentLength: 14,
					contentType: "image/jpeg",
					body: original(),
				},
			})
			.mockResolvedValueOnce({
				error: undefined,
				data: {
					contentLength: 14,
					contentType: "image/jpeg",
					body: original(),
				},
			});
		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: { stream, upload: vi.fn() },
		});
		mocks.optimizeImage.mockImplementationOnce(async (_context, { stream }) => {
			await Array.fromAsync(stream);
			return {
				error: { type: "basic", message: "processing failed" },
				data: undefined,
			};
		});
		mocks.getSingleCount.mockResolvedValueOnce({ error: undefined, data: 0 });

		const response = await processImage(
			{
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: { cache: { enabled: false, maxVariantsPerFile: 10 } },
					},
				},
			} as never,
			{
				key: "media/original.jpg",
				processKey: "media/processed.webp",
				focalPoint: null,
				fileMissing: true,
				sourceEtag: null,
				options: { format: "webp" },
			},
		);

		expect(stream).toHaveBeenCalledTimes(2);
		const chunks = await Array.fromAsync(
			response.data?.body as AsyncIterable<Buffer>,
		);
		expect(Buffer.concat(chunks).toString()).toBe("fallback-image");
	});

	test("sends a Node stream original that processing didn't read, without opening it again", async () => {
		const original = Readable.from([Buffer.from("original-image")]);
		const stream = vi.fn().mockResolvedValueOnce({
			error: undefined,
			data: { contentLength: 14, contentType: "image/jpeg", body: original },
		});
		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: { stream, upload: vi.fn() },
		});
		mocks.optimizeImage.mockResolvedValueOnce({
			error: undefined,
			data: { processed: false },
		});
		mocks.getSingleCount.mockResolvedValueOnce({ error: undefined, data: 0 });

		const response = await processImage(
			{
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: { cache: { enabled: false, maxVariantsPerFile: 10 } },
					},
				},
			} as never,
			{
				key: "media/original.jpg",
				processKey: "media/processed.webp",
				focalPoint: null,
				fileMissing: true,
				sourceEtag: null,
				options: { format: "webp" },
			},
		);

		expect(stream).toHaveBeenCalledTimes(1);
		expect(response.data?.body).toBe(original);
	});

	test("closes a Node stream original that processing returned a variant without reading", async () => {
		const original = Readable.from([Buffer.from("original-image")]);
		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: {
				stream: vi.fn().mockResolvedValueOnce({
					error: undefined,
					data: {
						contentLength: 14,
						contentType: "image/jpeg",
						body: original,
					},
				}),
				upload: vi.fn(),
			},
		});
		const processed = Buffer.from("processed-image");
		mocks.optimizeImage.mockResolvedValueOnce({
			error: undefined,
			data: {
				processed: true,
				buffer: processed,
				mimeType: "image/webp",
				size: processed.length,
				extension: "webp",
				shouldStore: false,
			},
		});
		mocks.getSingleCount.mockResolvedValueOnce({ error: undefined, data: 0 });

		await processImage(
			{
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: { cache: { enabled: false, maxVariantsPerFile: 10 } },
					},
				},
			} as never,
			{
				key: "media/original.jpg",
				processKey: "media/processed.webp",
				focalPoint: null,
				sourceEtag: null,
				options: { format: "webp" },
			},
		);

		await vi.waitFor(() => expect(original.destroyed).toBe(true));
	});

	test.each([
		{
			key: "media/original.svg",
			contentType: "image/svg+xml",
			source: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
		},
		{
			key: "media/original.png",
			contentType: "image/png",
			source: "original-png-bytes",
		},
	])(
		"returns the original $contentType response when processing is a no-op",
		async ({ key, contentType, source }) => {
			const sourceBytes = new TextEncoder().encode(source);
			const sourceBody = new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(sourceBytes);
					controller.close();
				},
			});

			mocks.checkHasMediaStorage.mockResolvedValueOnce({
				error: undefined,
				data: {
					stream: vi.fn().mockResolvedValue({
						error: undefined,
						data: {
							contentLength: sourceBytes.length,
							contentType,
							body: sourceBody,
							etag: "source-etag",
						},
					}),
					upload: vi.fn(),
				},
			});

			mocks.optimizeImage.mockResolvedValueOnce({
				error: undefined,
				data: {
					processed: false,
				},
			});

			mocks.getSingleCount.mockResolvedValueOnce({
				error: undefined,
				data: 0,
			});

			const response = await processImage(
				{
					db: {},
					config: {
						db: {},
						media: {
							limits: {},
							images: {
								cache: {
									enabled: false,
									maxVariantsPerFile: 10,
								},
							},
						},
					},
				} as never,
				{
					key,
					processKey: "media/processed.webp",
					focalPoint: null,
					sourceEtag: null,
					options: {
						format: "webp",
					},
				},
			);

			expect(response.error).toBeUndefined();
			expect(response.data).toMatchObject({
				key,
				contentLength: sourceBytes.length,
				contentType,
				etag: "source-etag",
			});
			expect(
				await readStream(response.data?.body as ReadableStream<Uint8Array>),
			).toBe(source);
		},
	);

	test("hashes the resized bytes for the etag when the original has none", async () => {
		const sourceBody = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new TextEncoder().encode("source-image"));
				controller.close();
			},
		});
		const processedBuffer = Buffer.from("processed-image");
		const processedEtag = crypto
			.createHash("md5")
			.update(processedBuffer)
			.digest("hex");

		mocks.checkHasMediaStorage.mockResolvedValueOnce({
			error: undefined,
			data: {
				stream: vi.fn().mockResolvedValue({
					error: undefined,
					data: {
						contentLength: 12,
						contentType: "image/png",
						body: sourceBody,
						etag: "source-etag",
					},
				}),
				upload: vi.fn(),
			},
		});

		mocks.optimizeImage.mockResolvedValueOnce({
			error: undefined,
			data: {
				processed: true,
				buffer: processedBuffer,
				mimeType: "image/webp",
				size: processedBuffer.length,
				extension: "webp",
				shouldStore: false,
			},
		});

		mocks.getSingleCount.mockResolvedValueOnce({
			error: undefined,
			data: 0,
		});

		const response = await processImage(
			{
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: {
							cache: {
								enabled: false,
								maxVariantsPerFile: 10,
							},
						},
					},
				},
			} as never,
			{
				key: "media/original.png",
				processKey: "media/processed.webp",
				focalPoint: null,
				sourceEtag: null,
				ifNoneMatch: `"${processedEtag}"`,
				options: {
					format: "webp",
				},
			},
		);

		expect(response.error).toBeUndefined();
		expect(response.data?.etag).toBe(processedEtag);
		expect(response.data?.notModified).toBe(true);
		expect(response.data?.body).toEqual(new Uint8Array());
	});

	describe("etags from the original", () => {
		afterEach(() => {
			vi.resetAllMocks();
		});

		/** Runs processImage for an image that is resized but not stored. */
		const runProcessImage = async (props: {
			sourceEtag: string;
			ifNoneMatch?: string;
			focalPoint?: { x: number; y: number };
		}) => {
			const processedBuffer = Buffer.from("processed-image");
			const stream = vi.fn().mockResolvedValue({
				error: undefined,
				data: {
					contentLength: 12,
					contentType: "image/png",
					body: new TextEncoder().encode("source-image"),
					etag: props.sourceEtag,
				},
			});

			mocks.checkHasMediaStorage.mockResolvedValue({
				error: undefined,
				data: { stream, upload: vi.fn() },
			});
			mocks.optimizeImage.mockResolvedValue({
				error: undefined,
				data: {
					processed: true,
					buffer: processedBuffer,
					mimeType: "image/webp",
					size: processedBuffer.length,
					extension: "webp",
					shouldStore: false,
				},
			});
			mocks.getSingleCount.mockResolvedValue({
				error: undefined,
				data: 0,
			});

			const response = await processImage(
				{
					db: {},
					config: {
						db: {},
						media: {
							limits: {},
							images: {
								cache: {
									enabled: false,
									maxVariantsPerFile: 10,
								},
							},
						},
					},
				} as never,
				{
					key: "media/original.png",
					processKey: "media/processed.webp",
					focalPoint: props.focalPoint ?? null,
					sourceEtag: props.sourceEtag,
					ifNoneMatch: props.ifNoneMatch,
					options: {
						format: "webp",
					},
				},
			);

			return { response, stream };
		};

		test("answers a matching revalidation without downloading or resizing the original", async () => {
			const first = await runProcessImage({ sourceEtag: "source-etag" });
			expect(first.response.data?.etag).toMatch(/^W\/"/);

			const second = await runProcessImage({
				sourceEtag: "source-etag",
				ifNoneMatch: first.response.data?.etag ?? undefined,
			});

			expect(second.response.data?.notModified).toBe(true);
			expect(second.stream).not.toHaveBeenCalled();
			expect(mocks.optimizeImage).toHaveBeenCalledTimes(1);
		});

		test.each([
			{ change: "the original", sourceEtag: "new-source-etag" },
			{
				change: "the focal point",
				sourceEtag: "source-etag",
				focalPoint: { x: 0.25, y: 0.75 },
			},
		])(
			"resizes again when $change changes",
			async ({ sourceEtag, focalPoint }) => {
				const first = await runProcessImage({ sourceEtag: "source-etag" });

				const second = await runProcessImage({
					sourceEtag,
					focalPoint,
					ifNoneMatch: first.response.data?.etag ?? undefined,
				});

				expect(second.response.data?.notModified).toBeUndefined();
				expect(second.response.data?.etag).not.toBe(first.response.data?.etag);
				expect(mocks.optimizeImage).toHaveBeenCalledTimes(2);
			},
		);
	});

	describe("stored variants", () => {
		//* each test runs a day after the last, so a write pause an earlier failed upload started has ended
		let day = 0;
		beforeEach(() => {
			vi.useFakeTimers({ toFake: ["Date"] });
			day += 1;
			vi.setSystemTime(Date.UTC(2030, 0, 1) + day * 86_400_000);
		});
		afterEach(() => {
			vi.useRealTimers();
			vi.resetAllMocks();
		});

		const processKey = "media/processed.webp";
		const size = Buffer.from("processed-image").length;

		/** Runs processImage for a variant that is resized and stored, after storage didn't have it. */
		const runStored = async (
			props: {
				fileMissing?: boolean;
				uploadFails?: boolean;
			} = {},
		) => {
			const processedBuffer = Buffer.from("processed-image");
			const upload = vi.fn().mockResolvedValue(
				props.uploadFails
					? {
							error: { type: "basic", message: "upload failed" },
							data: undefined,
						}
					: { error: undefined, data: {} },
			);
			mocks.checkHasMediaStorage.mockResolvedValue({
				error: undefined,
				data: {
					stream: vi.fn().mockResolvedValue({
						error: undefined,
						data: {
							contentLength: 12,
							contentType: "image/png",
							body: new TextEncoder().encode("source-image"),
							etag: "source-etag",
						},
					}),
					upload,
				},
			});
			mocks.optimizeImage.mockResolvedValue({
				error: undefined,
				data: {
					processed: true,
					buffer: processedBuffer,
					mimeType: "image/webp",
					size: processedBuffer.length,
					extension: "webp",
					shouldStore: true,
				},
			});
			mocks.getSingleCount.mockResolvedValue({ error: undefined, data: 0 });
			mocks.checkCanStore.mockResolvedValue({
				error: undefined,
				data: undefined,
			});
			mocks.adjustStorageUsage.mockResolvedValue({
				error: undefined,
				data: { applied: true },
			});

			const response = await processImage(
				{
					db: {},
					config: {
						db: {},
						media: {
							limits: { storageBytes: false },
							images: {
								cache: {
									enabled: true,
									maxVariantsPerFile: 10,
								},
							},
						},
					},
				} as never,
				{
					key: "media/original.png",
					processKey,
					focalPoint: null,
					fileMissing: props.fileMissing ?? true,
					sourceEtag: "source-etag",
					options: { format: "webp" },
				},
			);
			expect(response.error).toBeUndefined();
			return { upload };
		};

		/** The claim time this request recorded, which identifies its record. */
		const claimedAt = () => mocks.createIfMissing.mock.calls[0]?.[0].createdAt;

		const refunds = () =>
			mocks.adjustStorageUsage.mock.calls
				.map(([, input]) => input.delta)
				.filter((delta) => delta < 0);

		test("removes a record older than any upload whose file is missing, then stores the variant", async () => {
			mocks.deleteSingle.mockResolvedValue({
				error: undefined,
				data: { file_size: 40 },
			});
			mocks.createIfMissing.mockResolvedValue({
				error: undefined,
				data: { key: processKey },
			});
			mocks.selectSingle.mockResolvedValue({
				error: undefined,
				data: { key: processKey },
			});

			const before = Date.now();
			const { upload } = await runStored();

			const [{ where }] = mocks.deleteSingle.mock.calls[0];
			const cutoff = where.find(
				(clause: { key: string }) => clause.key === "created_at",
			);
			expect(cutoff.operator).toBe("<");
			expect(before - Date.parse(cutoff.value)).toBeGreaterThanOrEqual(
				constants.media.processedUploadSeconds * 1000,
			);
			expect(refunds()).toEqual([-40]);
			expect(upload).toHaveBeenCalledTimes(1);
		});

		test("leaves a record when storage only failed to read its file", async () => {
			mocks.createIfMissing.mockResolvedValue({
				error: undefined,
				data: undefined,
			});

			const { upload } = await runStored({ fileMissing: false });

			expect(mocks.deleteSingle).not.toHaveBeenCalled();
			expect(upload).not.toHaveBeenCalled();
			expect(refunds()).toEqual([-size]);
		});

		test("leaves a variant another request is still storing", async () => {
			mocks.deleteSingle.mockResolvedValue({
				error: undefined,
				data: undefined,
			});
			mocks.createIfMissing.mockResolvedValue({
				error: undefined,
				data: undefined,
			});

			const { upload } = await runStored();

			expect(upload).not.toHaveBeenCalled();
			expect(mocks.deleteFilesAfterCommit).not.toHaveBeenCalled();
		});

		test("removes its file when a clear removed its record during the upload", async () => {
			mocks.deleteSingle.mockResolvedValue({
				error: undefined,
				data: undefined,
			});
			mocks.createIfMissing.mockResolvedValue({
				error: undefined,
				data: { key: processKey },
			});
			mocks.selectSingle.mockResolvedValue({
				error: undefined,
				data: undefined,
			});

			await runStored();

			expect(mocks.selectSingle.mock.calls[0]?.[0].where).toContainEqual({
				key: "created_at",
				operator: "=",
				value: claimedAt(),
			});
			expect(mocks.deleteFilesAfterCommit).toHaveBeenCalledWith(
				expect.anything(),
				[expect.objectContaining({ key: processKey })],
			);
		});

		test("keeps its file while its record is there", async () => {
			mocks.deleteSingle.mockResolvedValue({
				error: undefined,
				data: undefined,
			});
			mocks.createIfMissing.mockResolvedValue({
				error: undefined,
				data: { key: processKey },
			});
			mocks.selectSingle.mockResolvedValue({
				error: undefined,
				data: { key: processKey },
			});

			await runStored();

			expect(mocks.deleteFilesAfterCommit).not.toHaveBeenCalled();
		});

		test.each([
			{
				record: "is still there",
				released: { file_size: size },
				expected: [-size],
			},
			{ record: "was cleared", released: undefined, expected: [] },
		])(
			"refunds a failed upload's record only when it $record",
			async ({ released, expected }) => {
				mocks.deleteSingle
					.mockResolvedValueOnce({ error: undefined, data: undefined })
					.mockResolvedValueOnce({ error: undefined, data: released });
				mocks.createIfMissing.mockResolvedValue({
					error: undefined,
					data: { key: processKey },
				});

				await runStored({ uploadFails: true });

				expect(mocks.deleteSingle.mock.calls[1]?.[0].where).toContainEqual({
					key: "created_at",
					operator: "=",
					value: claimedAt(),
				});
				expect(refunds()).toEqual(expected);
			},
		);
	});

	describe("variants being made", () => {
		afterEach(() => {
			vi.resetAllMocks();
		});

		test("are made once for requests that arrive while they're processed", async () => {
			const processedBuffer = Buffer.from("processed-image");
			const resized = Promise.withResolvers<void>();
			const stream = vi.fn().mockResolvedValue({
				error: undefined,
				data: {
					contentLength: 12,
					contentType: "image/png",
					body: new TextEncoder().encode("source-image"),
					etag: "source-etag",
				},
			});

			mocks.checkHasMediaStorage.mockResolvedValue({
				error: undefined,
				data: { stream, upload: vi.fn() },
			});
			mocks.optimizeImage.mockImplementation(async () => {
				await resized.promise;
				return {
					error: undefined,
					data: {
						processed: true,
						buffer: processedBuffer,
						mimeType: "image/webp",
						size: processedBuffer.length,
						extension: "webp",
						shouldStore: false,
					},
				};
			});
			mocks.getSingleCount.mockResolvedValue({ error: undefined, data: 0 });

			const context = {
				db: {},
				config: {
					db: {},
					media: {
						limits: {},
						images: { cache: { enabled: false, maxVariantsPerFile: 10 } },
					},
				},
			} as never;
			const input = {
				key: "media/original.png",
				processKey: "media/processed.webp",
				focalPoint: null,
				fileMissing: true,
				sourceEtag: "source-etag",
				options: { format: "webp" as const },
			};

			const requests = [
				processImage(context, input),
				processImage(context, input),
			];
			resized.resolve();
			const responses = await Promise.all(requests);

			expect(stream).toHaveBeenCalledTimes(1);
			expect(mocks.optimizeImage).toHaveBeenCalledTimes(1);
			for (const response of responses) {
				const chunks = await Array.fromAsync(
					response.data?.body as AsyncIterable<Buffer>,
				);
				expect(Buffer.concat(chunks).toString()).toBe("processed-image");
			}
		});
	});
});
