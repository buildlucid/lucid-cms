import { PassThrough } from "node:stream";
import type { ResolvedLucidConfig } from "../../types/config.js";
import { createBufferETag, matchesETag } from "../../utils/http/etag.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkHasMediaStorage from "../media/checks/check-has-media-storage.js";
import processVariant from "./process-variant.js";
import type {
	ProcessedVariant,
	ProcessImageInput,
	ProcessImageResponse,
} from "./types.js";

/** Variants each host is making, by process key, so requests for one share a single run. */
const runningVariants = new WeakMap<
	ResolvedLucidConfig,
	Map<string, Promise<ProcessedVariant | null>>
>();

const getRunningVariants = (config: ResolvedLucidConfig) => {
	let variants = runningVariants.get(config);
	if (!variants) {
		variants = new Map();
		runningVariants.set(config, variants);
	}
	return variants;
};

/**
 * Resizes and optionally stores images, for a variant storage doesn't have. A matching
 * source-based ETag skips downloading and resizing, and requests for a variant that's being made
 * wait for its bytes instead of making it again.
 */
const processImage: ServiceFn<
	[
		ProcessImageInput & {
			/** Source ETag, or null to hash the resized bytes. */
			sourceEtag: string | null;
		},
	],
	ProcessImageResponse
> = async (context, data) => {
	const mediaStorageRes = await checkHasMediaStorage(context, {
		adapterKey: data.adapterKey,
	});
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

	const variants = getRunningVariants(context.config);
	const running = variants.get(data.processKey);
	if (running) {
		const variant = await running;

		//* the run serves the original instead, so this request does too
		if (variant === null) {
			const mediaRes = await mediaStorageRes.data.stream(context, {
				key: data.key,
			});
			if (mediaRes.error) return mediaRes;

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

		const etag = sourceBasedEtag ?? createBufferETag(variant.buffer);
		if (data.ifNoneMatch && matchesETag(data.ifNoneMatch, etag)) {
			return {
				error: undefined,
				data: {
					key: data.processKey,
					contentLength: undefined,
					contentType: variant.mimeType,
					body: new Uint8Array(),
					etag,
					notModified: true,
				},
			};
		}

		const body = new PassThrough();
		body.end(variant.buffer);

		return {
			error: undefined,
			data: {
				key: data.processKey,
				contentLength: variant.size,
				contentType: variant.mimeType,
				body,
				etag,
			},
		};
	}

	const published = Promise.withResolvers<ProcessedVariant | null>();
	variants.set(data.processKey, published.promise);

	try {
		return await processVariant(context, {
			key: data.key,
			adapterKey: data.adapterKey,
			processKey: data.processKey,
			focalPoint: data.focalPoint,
			hdr: data.hdr,
			fileMissing: data.fileMissing,
			ifNoneMatch: data.ifNoneMatch,
			options: data.options,
			storage: mediaStorageRes.data,
			sourceBasedEtag,
			publish: published.resolve,
		});
	} finally {
		//* a run that ends without resized bytes serves the original
		published.resolve(null);
		variants.delete(data.processKey);
	}
};

export default processImage;
