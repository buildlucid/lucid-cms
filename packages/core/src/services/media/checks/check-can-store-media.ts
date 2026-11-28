import { copy } from "../../../libs/i18n/index.js";
import type { MediaType } from "../../../types/response.js";
import { formatBytes } from "../../../utils/helpers/index.js";
import getUploadLimit from "../../../utils/media/get-upload-limit.js";
import type { ServiceFn } from "../../../utils/services/types.js";

/** Refuses files over the upload limit for their type, or a caller's lower limit. */
const checkCanStoreMedia: ServiceFn<
	[
		{
			size: number;
			type: MediaType;
			maxBytes?: number;
		},
	],
	undefined
> = async (context, data) => {
	const maxFileSize = Math.min(
		getUploadLimit(context.config, data.type),
		data.maxBytes ?? Infinity,
	);

	if (data.size > maxFileSize) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.files.validation.size.limit.exceeded", {
					data: {
						size: formatBytes(maxFileSize),
					},
				}),
				status: 413,
				errors: {
					file: {
						code: "storage",
						message: copy("server:core.files.validation.size.limit.exceeded", {
							data: {
								size: formatBytes(maxFileSize),
							},
						}),
					},
				},
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: undefined,
	};
};

export default checkCanStoreMedia;
