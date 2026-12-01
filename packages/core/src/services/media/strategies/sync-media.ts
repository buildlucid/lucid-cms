import constants from "../../../constants/constants.js";
import { copy } from "../../../libs/i18n/index.js";
import type {
	MediaAdapterData,
	MediaHdr,
	MediaStatus,
	MediaType,
} from "../../../types/response.js";
import { formatBytes } from "../../../utils/helpers/index.js";
import mediaAdapterDataSchema from "../../../utils/media/adapter-data.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import adjustStorageUsage from "../adjust-storage-usage.js";
import checkCanStoreMedia from "../checks/check-can-store-media.js";
import checkHasMediaStorage from "../checks/check-has-media-storage.js";
import detectStreamHdr from "../helpers/detect-stream-hdr.js";
import validateUploadedMedia from "../helpers/validate-uploaded-media.js";

/** A checked upload, ready to be saved as media. */
export type SyncedMedia = {
	mimeType: string;
	name: string;
	type: MediaType;
	extension: string;
	size: number;
	key: string;
	etag: string | null;
	status: MediaStatus;
	width: number | null;
	height: number | null;
	duration: number | null;
	/** HDR encoding detected from the file. */
	hdr: MediaHdr | null;
	storageAdapterKey: string;
	storageAdapterData: MediaAdapterData | null;
};

/**
 * Checks an upload's size, type and the storage it needs, and counts it as stored. A refused
 * upload is deleted.
 */
const syncMedia: ServiceFn<
	[
		{
			key: string;
			/** The storage adapter the upload went to. */
			adapterKey: string;
			fileName: string;
			expectedSize?: number;
			validation?: { maxBytes?: number; mimeTypes?: readonly string[] };
			allowedType?: MediaType;
			/** The file this one replaces, whose type it must keep and whose size it takes over. */
			replaces?: { size: number; type: MediaType };
		},
	],
	SyncedMedia
> = async (context, data) => {
	//* processed variants live under their own prefix, which a stored file can't share
	if (data.key.startsWith(`${constants.media.processedKey}/`)) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.media.errors.not.awaiting.sync"),
			},
			data: undefined,
		};
	}

	const mediaStorageRes = await checkHasMediaStorage(context, {
		adapterKey: data.adapterKey,
	});
	if (mediaStorageRes.error) return mediaStorageRes;

	const mediaMetaRes = await mediaStorageRes.data.getMeta(context, {
		key: data.key,
	});
	if (mediaMetaRes.error) return mediaMetaRes;

	if (
		data.expectedSize !== undefined &&
		data.expectedSize !== mediaMetaRes.data.size
	) {
		return {
			error: {
				status: 400,
				message: copy("server:core.media.upload.size.mismatch"),
			},
			data: undefined,
		};
	}

	const storageAdapterData = mediaAdapterDataSchema
		.nullable()
		.parse(mediaMetaRes.data.adapterData ?? null);

	//* A processing provider may return a rendition instead of the original.
	const stream =
		mediaMetaRes.data.status === "processing"
			? undefined
			: mediaStorageRes.data.stream;

	const fileMetaData = await validateUploadedMedia({
		context,
		stream,
		key: data.key,
		mimeType: mediaMetaRes.data.mimeType,
		fileName: data.fileName,
		allowedType: data.allowedType,
		mimeTypes: data.validation?.mimeTypes,
		expectedType: data.replaces?.type,
	});
	if (fileMetaData.error) {
		await mediaStorageRes.data.delete(context, {
			key: data.key,
		});
		return fileMetaData;
	}

	//* uploads go to an adapter by their declared type, so a file that turns out to be another type is refused
	const storedTypes = mediaStorageRes.data.types;
	if (storedTypes && !storedTypes.includes(fileMetaData.data.type)) {
		await mediaStorageRes.data.delete(context, {
			key: data.key,
		});
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					file: {
						code: "media_error",
						message: copy("server:core.media.errors.detected.type.mismatch"),
					},
				},
			},
			data: undefined,
		};
	}

	//* Inspect HDR before locking the storage counter to avoid delaying other uploads.
	const hdr =
		stream && fileMetaData.data.type === "image"
			? await detectStreamHdr(context, stream, {
					key: data.key,
					mimeType: fileMetaData.data.mimeType,
				})
			: null;

	const proposedSizeRes = await checkCanStoreMedia(context, {
		size: mediaMetaRes.data.size,
		type: fileMetaData.data.type,
		maxBytes: data.validation?.maxBytes,
	});
	if (proposedSizeRes.error) {
		await mediaStorageRes.data.delete(context, {
			key: data.key,
		});
		return proposedSizeRes;
	}

	const storageLimit = context.config.media.limits.storageBytes;
	const adjustStorageRes = await adjustStorageUsage(context, {
		delta: mediaMetaRes.data.size - (data.replaces?.size ?? 0),
		max: storageLimit === false ? undefined : storageLimit,
		min: 0,
	});
	if (adjustStorageRes.error) return adjustStorageRes;

	if (!adjustStorageRes.data.applied) {
		if (storageLimit === false) {
			return {
				error: {
					type: "basic",
					status: 500,
				},
				data: undefined,
			};
		}

		await mediaStorageRes.data.delete(context, {
			key: data.key,
		});

		return {
			error: {
				type: "basic",
				message: copy("server:core.files.validation.storage.limit.exceeded", {
					data: {
						size: formatBytes(storageLimit),
					},
				}),
				status: 413,
				errors: {
					file: {
						code: "storage",
						message: copy(
							"server:core.files.validation.storage.limit.exceeded",
							{
								data: {
									size: formatBytes(storageLimit),
								},
							},
						),
					},
				},
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: {
			mimeType: fileMetaData.data.mimeType,
			type: fileMetaData.data.type,
			extension: fileMetaData.data.extension,
			size: mediaMetaRes.data.size,
			name: data.fileName,
			key: data.key,
			etag: mediaMetaRes.data.etag,
			status: mediaMetaRes.data.status,
			width: mediaMetaRes.data.width ?? null,
			height: mediaMetaRes.data.height ?? null,
			duration: mediaMetaRes.data.duration ?? null,
			hdr,
			storageAdapterKey: mediaStorageRes.data.key,
			storageAdapterData,
		},
	};
};

export default syncMedia;
