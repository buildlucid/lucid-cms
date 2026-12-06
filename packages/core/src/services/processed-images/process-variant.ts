import { PassThrough } from "node:stream";
import constants from "../../constants/constants.js";
import type { QueryBuilderWhere } from "../../libs/db/query-builder/index.js";
import {
	splitBodyForProcessing,
	toWebReadable,
} from "../../libs/media-storage/normalize-body.js";
import type { ResolvedMediaStorageAdapter } from "../../libs/media-storage/types.js";
import { ProcessedImagesRepository } from "../../libs/repositories/index.js";
import { createLimiter, createWritePause } from "../../utils/helpers/index.js";
import { createBufferETag, matchesETag } from "../../utils/http/etag.js";
import type { ServiceFn } from "../../utils/services/types.js";
import adjustStorageUsage from "../media/adjust-storage-usage.js";
import deleteFilesAfterCommit from "../media/helpers/delete-files-after-commit.js";
import checkCanStore from "./checks/check-can-store.js";
import getSingleCount from "./get-single-count.js";
import optimizeImage from "./optimize-image.js";
import type {
	ProcessedVariant,
	ProcessImageInput,
	ProcessImageResponse,
} from "./types.js";

const processedImageWrites = createWritePause({
	action: "store a processed image",
	scope: constants.logScopes.lucid,
});
const variantSlots = createLimiter(constants.media.processingConcurrency);

/**
 * Limits concurrent downloads and resizes. Publishes resized bytes to waiting requests before
 * optional storage.
 */
const processVariant: ServiceFn<
	[
		ProcessImageInput & {
			storage: ResolvedMediaStorageAdapter;
			/** Weak ETag from the original, or null to hash the resized bytes. */
			sourceBasedEtag: string | null;
			publish: (variant: ProcessedVariant) => void;
		},
	],
	ProcessImageResponse
> = async (context, data) => {
	const ProcessedImages = new ProcessedImagesRepository(context.db);

	//* Remove stale claims with missing files before checking variant limits.
	if (data.fileMissing && context.config.media.images.cache.enabled) {
		const abandonedRes = await ProcessedImages.deleteSingle({
			returning: ["file_size"],
			where: [
				{ key: "key", operator: "=", value: data.processKey },
				{
					key: "created_at",
					operator: "<",
					value: new Date(
						Date.now() - constants.media.processedUploadSeconds * 1000,
					).toISOString(),
				},
			],
		});
		if (abandonedRes.data) {
			await adjustStorageUsage(context, {
				delta: abandonedRes.data.file_size * -1,
				min: 0,
			});
		}
	}

	//* only reading and resizing take a slot, as they hold the original in memory
	const { mediaRes, resized } = await variantSlots(async () => {
		const mediaRes = await data.storage.stream(context, {
			key: data.key,
		});
		if (mediaRes.error || !mediaRes.data.contentType?.startsWith("image/")) {
			return { mediaRes, resized: undefined };
		}

		//* the count only decides whether to store the variant, so it doesn't hold the slot
		const counting = getSingleCount(context, {
			key: data.key,
		});
		const { processingBody, fallbackBody } = splitBodyForProcessing(
			mediaRes.data.body,
		);
		//* the body is only opened once processing reads it, so an unread Node stream can still
		//* be sent, and Lucid keeps the reader to close it whatever processing does
		const opened: { reader?: ReadableStreamDefaultReader<Uint8Array> } = {};
		const processingStream = new ReadableStream<Uint8Array>(
			{
				async pull(controller) {
					opened.reader ??= toWebReadable(processingBody).getReader();
					const result = await opened.reader.read();
					if (result.done) controller.close();
					else controller.enqueue(result.value);
				},
				//* opens the body if processing hadn't, so it's closed and not sent later; not awaited,
				//* as canceling a tee branch waits for the fallback branch, used or closed after processing
				cancel: (reason) => {
					opened.reader ??= toWebReadable(processingBody).getReader();
					opened.reader.cancel(reason).catch(() => {});
				},
			},
			{ highWaterMark: 0 },
		);
		const imageRes = await optimizeImage(context, {
			stream: processingStream,
			options: { ...data.options, focalPoint: data.focalPoint ?? undefined },
			hdr: data.hdr,
		});

		return {
			mediaRes,
			resized: {
				processingBody,
				opened,
				fallbackBody,
				imageRes,
				counting,
			},
		};
	});
	if (mediaRes.error) return mediaRes;

	if (!resized) {
		return {
			error: undefined,
			data: {
				key: data.key,
				contentLength: mediaRes.data.contentLength,
				contentType: mediaRes.data.contentType,
				body: mediaRes.data.body,
				etag: mediaRes.data.etag,
			},
		};
	}
	const { processingBody, opened, fallbackBody, imageRes, counting } = resized;

	if (imageRes.error || !imageRes.data || !imageRes.data.processed) {
		//* Reuse an unread Node stream. Otherwise close the processing body and use the copy or reread.
		const unread = !fallbackBody && opened.reader === undefined;
		if (!unread) {
			(opened.reader ?? toWebReadable(processingBody)).cancel().catch(() => {});
		}

		const body = fallbackBody ?? (unread ? processingBody : null);
		const originalRes = body
			? { error: undefined, data: { ...mediaRes.data, body } }
			: await data.storage.stream(context, { key: data.key });
		if (originalRes.error) return originalRes;

		return {
			error: undefined,
			data: {
				key: data.key,
				contentLength: originalRes.data.contentLength,
				contentType: originalRes.data.contentType,
				body: originalRes.data.body,
				etag: originalRes.data.etag,
			},
		};
	}

	data.publish(imageRes.data);
	//* Close the original, which processing may not have read to the end, and its unused copy.
	(opened.reader ?? toWebReadable(processingBody)).cancel().catch(() => {});
	if (fallbackBody instanceof ReadableStream) {
		fallbackBody.cancel().catch(() => {});
	}

	let processedEtag =
		data.sourceBasedEtag ?? createBufferETag(imageRes.data.buffer);

	//* Only reachable with a match when the original has no ETag.
	if (data.ifNoneMatch && matchesETag(data.ifNoneMatch, processedEtag)) {
		return {
			error: undefined,
			data: {
				key: data.processKey,
				contentLength: undefined,
				contentType: imageRes.data.mimeType,
				body: new Uint8Array(),
				etag: processedEtag,
				notModified: true,
			},
		};
	}

	const stream = new PassThrough();
	stream.end(imageRes.data.buffer);

	if (!imageRes.data.shouldStore) {
		return {
			error: undefined,
			data: {
				key: data.processKey,
				contentLength: imageRes.data.size,
				contentType: imageRes.data.mimeType,
				body: stream,
				etag: processedEtag,
			},
		};
	}

	const processedCountRes = await counting;
	if (
		processedCountRes.error ||
		processedCountRes.data >=
			context.config.media.images.cache.maxVariantsPerFile
	) {
		return {
			error: undefined,
			data: {
				key: data.processKey,
				contentLength: imageRes.data.size,
				contentType: imageRes.data.mimeType,
				body: stream,
				etag: processedEtag,
			},
		};
	}

	const canStoreRes = await checkCanStore(context, {
		size: imageRes.data.size,
	});
	if (canStoreRes.error) {
		return {
			error: undefined,
			data: {
				key: data.processKey,
				contentLength: imageRes.data.size,
				contentType: imageRes.data.mimeType,
				body: stream,
				etag: processedEtag,
			},
		};
	}

	if (
		context.config.media.images.cache.enabled &&
		!processedImageWrites.isPaused()
	) {
		const storageLimit = context.config.media.limits.storageBytes;
		const adjustStorageRes = await adjustStorageUsage(context, {
			delta: imageRes.data.size,
			max: storageLimit === false ? undefined : storageLimit,
			min: 0,
		});
		if (adjustStorageRes.error || !adjustStorageRes.data.applied) {
			if (adjustStorageRes.error) processedImageWrites.pause();
			return {
				error: undefined,
				data: {
					key: data.processKey,
					contentLength: imageRes.data.size,
					contentType: imageRes.data.mimeType,
					body: stream,
					etag: processedEtag,
				},
			};
		}

		//* The claim timestamp distinguishes this upload from a later claim.
		const claimedAt = new Date().toISOString();
		const claimRes = await ProcessedImages.createIfMissing({
			key: data.processKey,
			mediaKey: data.key,
			adapterKey: data.storage.key,
			fileSize: imageRes.data.size,
			createdAt: claimedAt,
		});
		if (claimRes.error !== undefined || claimRes.data === undefined) {
			//* Pause on claim errors. A competing claim only refunds this request's reserved bytes.
			if (claimRes.error !== undefined) processedImageWrites.pause();
			await adjustStorageUsage(context, {
				delta: imageRes.data.size * -1,
				min: 0,
			});

			return {
				error: undefined,
				data: {
					key: data.processKey,
					contentLength: imageRes.data.size,
					contentType: imageRes.data.mimeType,
					body: stream,
					etag: processedEtag,
				},
			};
		}

		const uploadRes = await data.storage.upload(context, {
			key: data.processKey,
			body: imageRes.data.buffer,
			mimeType: imageRes.data.mimeType,
			extension: imageRes.data.extension,
			size: imageRes.data.size,
			type: "image",
		});
		const ownRecord: QueryBuilderWhere<"lucid_processed_images"> = [
			{ key: "key", operator: "=", value: data.processKey },
			{ key: "created_at", operator: "=", value: claimedAt },
		];
		if (uploadRes.error !== undefined) {
			processedImageWrites.pause();
			//* Refund only if this request still owns the claim.
			const releasedRes = await ProcessedImages.deleteSingle({
				returning: ["file_size"],
				where: ownRecord,
			});
			if (releasedRes.data) {
				await adjustStorageUsage(context, {
					delta: releasedRes.data.file_size * -1,
					min: 0,
				});
			}

			return {
				error: undefined,
				data: {
					key: data.processKey,
					contentLength: imageRes.data.size,
					contentType: imageRes.data.mimeType,
					body: stream,
					etag: processedEtag,
				},
			};
		}

		if (uploadRes.data?.etag) {
			processedEtag = uploadRes.data.etag;
		}

		//* A concurrent clear can refund the claim before the file exists.
		const recordRes = await ProcessedImages.selectSingle({
			select: ["key"],
			where: ownRecord,
		});
		if (recordRes.error === undefined && recordRes.data === undefined) {
			await deleteFilesAfterCommit(context, [
				{ key: data.processKey, adapterKey: data.storage.key },
			]);
		}
	}

	return {
		error: undefined,
		data: {
			key: data.processKey,
			contentLength: imageRes.data.size,
			contentType: imageRes.data.mimeType,
			body: stream,
			etag: processedEtag,
		},
	};
};

export default processVariant;
