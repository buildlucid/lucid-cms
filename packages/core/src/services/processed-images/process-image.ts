import { PassThrough } from "node:stream";
import constants from "../../constants/constants.js";
import type { QueryBuilderWhere } from "../../libs/db/query-builder/index.js";
import type { MediaTransformationOptions } from "../../libs/media-delivery/types.js";
import {
	splitBodyForProcessing,
	toNodeReadable,
} from "../../libs/media-storage/normalize-body.js";
import type { MediaStorageAdapterStreamBody } from "../../libs/media-storage/types.js";
import { ProcessedImagesRepository } from "../../libs/repositories/index.js";
import { createWritePause } from "../../utils/helpers/index.js";
import { createBufferETag, matchesETag } from "../../utils/http/etag.js";
import type { ServiceFn } from "../../utils/services/types.js";
import adjustStorageUsage from "../media/adjust-storage-usage.js";
import checkHasMediaStorage from "../media/checks/check-has-media-storage.js";
import deleteFilesAfterCommit from "../media/helpers/delete-files-after-commit.js";
import checkCanStore from "./checks/check-can-store.js";
import getSingleCount from "./get-single-count.js";
import optimizeImage from "./optimize-image.js";

const processedImageWrites = createWritePause({
	action: "store a processed image",
	scope: constants.logScopes.lucid,
});

/**
 * Resizes and optionally stores images, for a variant storage doesn't have. A matching
 * source-based ETag skips downloading and resizing.
 */
const processImage: ServiceFn<
	[
		{
			key: string;
			processKey: string;
			/** The media's focal point, which cover crops keep in frame. */
			focalPoint: { x: number; y: number } | null;
			/** Whether storage reported the variant's file missing, rather than failing to read it. */
			fileMissing: boolean;
			/** Source ETag, or null to hash the resized bytes. */
			sourceEtag: string | null;
			ifNoneMatch?: string;
			options: MediaTransformationOptions;
		},
	],
	{
		key: string;
		contentLength: number | undefined;
		contentType: string | undefined;
		body: MediaStorageAdapterStreamBody;
		etag?: string | null;
		notModified?: boolean;
	}
> = async (context, data) => {
	const mediaStorageRes = await checkHasMediaStorage(context);
	if (mediaStorageRes.error) return mediaStorageRes;

	//* Weak, as resizing the same original isn't guaranteed to give identical bytes.
	const sourceBasedEtag = data.sourceEtag
		? `W/"${createBufferETag(
				Buffer.from(
					JSON.stringify([data.sourceEtag, data.processKey, data.focalPoint]),
				),
			)}"`
		: null;

	if (
		sourceBasedEtag &&
		data.ifNoneMatch &&
		matchesETag(data.ifNoneMatch, sourceBasedEtag)
	) {
		return {
			error: undefined,
			data: {
				key: data.processKey,
				contentLength: undefined,
				contentType: undefined,
				body: new Uint8Array(),
				etag: sourceBasedEtag,
				notModified: true,
			},
		};
	}

	const mediaRes = await mediaStorageRes.data.stream(context, {
		key: data.key,
	});
	if (mediaRes.error) return mediaRes;

	if (!mediaRes.data?.contentType?.startsWith("image/")) {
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

	const { processingBody, fallbackBody } = splitBodyForProcessing(
		mediaRes.data.body,
	);

	const [imageRes, processedCountRes] = await Promise.all([
		optimizeImage(context, {
			stream: toNodeReadable(processingBody),
			options: { ...data.options, focalPoint: data.focalPoint ?? undefined },
		}),
		getSingleCount(context, {
			key: data.key,
		}),
	]);

	if (
		imageRes.error ||
		processedCountRes.error ||
		!imageRes.data ||
		!imageRes.data.processed
	) {
		return {
			error: undefined,
			data: {
				key: data.key,
				contentLength: mediaRes.data.contentLength,
				contentType: mediaRes.data.contentType,
				body: fallbackBody,
				etag: mediaRes.data.etag,
			},
		};
	}

	let processedEtag = sourceBasedEtag ?? createBufferETag(imageRes.data.buffer);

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

	if (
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

		const uploadRes = await mediaStorageRes.data.upload(context, {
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
			await deleteFilesAfterCommit(context, [data.processKey]);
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

export default processImage;
