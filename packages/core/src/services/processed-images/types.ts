import type {
	MediaDeliveryProcessResult,
	MediaTransformationOptions,
} from "../../libs/media-delivery/types.js";
import type { MediaStorageAdapterStreamBody } from "../../libs/media-storage/types.js";
import type { MediaHdr } from "../../types/response.js";

/** Which variant of an original a request asks for. */
export type ProcessImageInput = {
	key: string;
	/** The storage adapter holding the original, which stores its variants too. */
	adapterKey: string;
	processKey: string;
	/** The media's focal point, which cover crops keep in frame. */
	focalPoint: { x: number; y: number } | null;
	/** HDR encoding of the source image. */
	hdr: MediaHdr | null;
	/** Whether storage reported the variant's file missing, rather than failing to read it. */
	fileMissing: boolean;
	ifNoneMatch?: string;
	options: MediaTransformationOptions;
};

/** A processed variant, or the original when it can't be processed. */
export type ProcessImageResponse = {
	key: string;
	contentLength: number | undefined;
	contentType: string | undefined;
	body: MediaStorageAdapterStreamBody;
	etag?: string | null;
	notModified?: boolean;
};

/** A variant's resized bytes, which requests for it share while it's processed. */
export type ProcessedVariant = Extract<
	MediaDeliveryProcessResult,
	{ processed: true }
>;
