import { copy } from "../../../libs/i18n/index.js";
import type { ResolvedMediaStorageAdapter } from "../../../libs/media-storage/types.js";
import type { MediaType } from "../../../types/response.js";
import type { FileMetadata } from "../../../utils/media/index.js";
import { getFileMetadata } from "../../../utils/media/index.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import detectStreamMimeType from "./detect-stream-mime-type.js";

/**
 * Validates a stored upload using sniffed bytes where possible, while falling
 * back to adapter metadata for formats `file-type` cannot identify, or when
 * there's no `stream` to read the bytes with.
 */
const validateUploadedMedia = async (props: {
	context: ServiceContext;
	stream?: ResolvedMediaStorageAdapter["stream"];
	key: string;
	fileName: string;
	mimeType: string | null;
	allowedType?: MediaType;
	mimeTypes?: readonly string[];
	expectedType?: MediaType;
}): ServiceResponse<FileMetadata> => {
	const detectedMimeType = props.stream
		? await detectStreamMimeType(props.context, props.stream, props.key)
		: null;
	const storedMetaRes = await getFileMetadata({
		mimeType: props.mimeType,
		fileName: props.fileName,
	});
	if (storedMetaRes.error) return storedMetaRes;

	const detectedMetaRes = detectedMimeType
		? await getFileMetadata({
				mimeType: detectedMimeType,
				fileName: props.fileName,
			})
		: undefined;
	if (detectedMetaRes?.error) return detectedMetaRes;

	if (
		detectedMetaRes?.data &&
		storedMetaRes.data.type !== "unknown" &&
		detectedMetaRes.data.type !== "unknown" &&
		storedMetaRes.data.type !== detectedMetaRes.data.type
	) {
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

	const fileMetaData = detectedMetaRes?.data ?? storedMetaRes.data;

	if (
		props.mimeTypes &&
		!props.mimeTypes.some((allowed) =>
			allowed.endsWith("/*")
				? fileMetaData.mimeType.startsWith(allowed.slice(0, -1))
				: allowed === fileMetaData.mimeType,
		)
	) {
		return {
			error: {
				status: 400,
				errors: {
					file: {
						code: "media_error",
						message: copy("server:core.media.upload.mime.invalid"),
					},
				},
			},
			data: undefined,
		};
	}

	if (
		props.allowedType !== undefined &&
		fileMetaData.type !== props.allowedType
	) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					file: {
						code: "media_error",
						message: copy("server:core.media.errors.invalid.type", {
							data: {
								type: props.allowedType,
							},
						}),
					},
				},
			},
			data: undefined,
		};
	}

	if (
		props.expectedType !== undefined &&
		fileMetaData.type !== props.expectedType
	) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					file: {
						code: "media_error",
						message: copy("server:core.media.errors.type.change.not.allowed"),
					},
				},
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: fileMetaData,
	};
};

export default validateUploadedMedia;
