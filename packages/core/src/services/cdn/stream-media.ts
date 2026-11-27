import mime from "mime";
import { copy } from "../../libs/i18n/index.js";
import type { MediaStorageAdapterStreamBody } from "../../libs/media-storage/types.js";
import type { StreamSingleQueryParams } from "../../schemas/cdn.js";
import {
	generateProcessKey,
	isProcessedImageKey,
	normalizeMediaKey,
	resolveProcessingRequest,
} from "../../utils/media/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkHasMediaStorage from "../media/checks/check-has-media-storage.js";
import processImage from "../processed-images/process-image.js";

/**
 * Streams the canonical media key and applies presets or formats on demand.
 */
const streamMedia: ServiceFn<
	[
		{
			key: string;
			/** The media's stored type, which names processed variants that keep its format. */
			mimeType: string;
			/** The media's focal point, which names and crops its processed variants. */
			focalPoint: { x: number; y: number } | null;
			query: StreamSingleQueryParams;
			accept: string | undefined;
			ifNoneMatch?: string;
			range?: {
				start: number;
				end?: number;
			};
		},
	],
	{
		key: string;
		contentLength: number | undefined;
		contentType: string | undefined;
		body: MediaStorageAdapterStreamBody;
		etag?: string | null;
		notModified?: boolean;
		isPartialContent?: boolean;
		totalSize?: number;
		range?: {
			start: number;
			end: number;
		};
		/** The original was sent in place of the requested variant, such as when processing failed or hit its limit. */
		servedOriginal?: boolean;
	}
> = async (context, data) => {
	const mediaStorageRes = await checkHasMediaStorage(context);
	if (mediaStorageRes.error) return mediaStorageRes;

	const normalizedKey = normalizeMediaKey(data.key);
	const isProcessedKey = isProcessedImageKey(normalizedKey);

	if (isProcessedKey) {
		return {
			error: {
				type: "basic",
				status: 404,
				name: copy("server:core.media.not.found.name"),
				message: copy("server:core.media.not.found.message"),
			},
			data: undefined,
		};
	}

	const processingRequest = resolveProcessingRequest({
		presets: context.config.media.images.presets,
		allowFormatQuery: context.config.media.images.allowFormatQuery,
		query: data.query,
		accept: data.accept,
	});

	if (!processingRequest.hasProcessing) {
		const res = await mediaStorageRes.data.stream(context, {
			key: normalizedKey,
			ifNoneMatch: data.ifNoneMatch,
			range: data.range,
		});
		if (res.error) return res;
		return {
			error: undefined,
			data: {
				key: normalizedKey,
				contentLength: res.data.contentLength,
				contentType: res.data.contentType,
				body: res.data.body,
				etag: res.data.etag,
				notModified: res.data.notModified,
				isPartialContent: res.data.isPartialContent,
				totalSize: res.data.totalSize,
				range: res.data.range,
			},
		};
	}

	// ------------------------------
	// Processed Image
	const processKey = generateProcessKey({
		key: normalizedKey,
		extension: processingRequest.format ?? mime.getExtension(data.mimeType),
		focalPoint: data.focalPoint,
		options: {
			format: processingRequest.format,
			quality: processingRequest.quality,
			width: processingRequest.width,
			height: processingRequest.height,
			fit: processingRequest.fit,
			rotate: processingRequest.rotate,
		},
	});

	const res = await mediaStorageRes.data.stream(context, {
		key: processKey,
		ifNoneMatch: data.ifNoneMatch,
		range: data.range,
	});
	if (res.data) {
		return {
			error: undefined,
			data: {
				key: processKey,
				contentLength: res.data.contentLength,
				contentType: res.data.contentType,
				body: res.data.body,
				etag: res.data.etag,
				notModified: res.data.notModified,
				isPartialContent: res.data.isPartialContent,
				totalSize: res.data.totalSize,
				range: res.data.range,
			},
		};
	}

	const sourceMetaRes = await mediaStorageRes.data.getMeta(context, {
		key: normalizedKey,
	});
	if (sourceMetaRes.error) return sourceMetaRes;

	const processed = await processImage(context, {
		key: normalizedKey,
		processKey: processKey,
		focalPoint: data.focalPoint,
		fileMissing: res.error?.status === 404,
		sourceEtag: sourceMetaRes.data.etag,
		ifNoneMatch: data.ifNoneMatch,
		options: {
			format: processingRequest.format,
			quality: processingRequest.quality,
			width: processingRequest.width,
			height: processingRequest.height,
			fit: processingRequest.fit,
			rotate: processingRequest.rotate,
		},
	});
	if (processed.error) return processed;

	return {
		error: undefined,
		data: {
			...processed.data,
			servedOriginal: processed.data.key !== processKey,
		},
	};
};

export default streamMedia;
