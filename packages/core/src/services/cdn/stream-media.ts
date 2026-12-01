import mime from "mime";
import type { MediaStorageAdapterStreamBody } from "../../libs/media-storage/types.js";
import type { StreamSingleQueryParams } from "../../schemas/cdn.js";
import type { MediaHdr } from "../../types/response.js";
import {
	generateProcessKey,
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
			/** The storage adapter holding the file. */
			adapterKey: string;
			/** The media's stored type, which names processed variants that keep its format. */
			mimeType: string;
			/** The media's focal point, which names and crops its processed variants. */
			focalPoint: { x: number; y: number } | null;
			/** HDR encoding of the source image. */
			hdr: MediaHdr | null;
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
	const mediaStorageRes = await checkHasMediaStorage(context, {
		adapterKey: data.adapterKey,
	});
	if (mediaStorageRes.error) return mediaStorageRes;

	const processingRequest = resolveProcessingRequest({
		presets: context.config.media.images.presets,
		allowFormatQuery: context.config.media.images.allowFormatQuery,
		query: data.query,
		accept: data.accept,
	});

	if (!processingRequest.hasProcessing) {
		const res = await mediaStorageRes.data.stream(context, {
			key: data.key,
			ifNoneMatch: data.ifNoneMatch,
			range: data.range,
		});
		if (res.error) return res;
		return {
			error: undefined,
			data: {
				key: data.key,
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
		key: data.key,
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
		key: data.key,
	});
	if (sourceMetaRes.error) return sourceMetaRes;

	const processed = await processImage(context, {
		key: data.key,
		adapterKey: data.adapterKey,
		processKey: processKey,
		focalPoint: data.focalPoint,
		hdr: data.hdr,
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
