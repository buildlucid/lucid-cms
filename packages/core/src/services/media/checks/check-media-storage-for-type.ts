import { copy } from "../../../libs/i18n/index.js";
import selectMediaStorageAdapter from "../../../libs/media-storage/select-adapter.js";
import type { ResolvedMediaStorageAdapter } from "../../../libs/media-storage/types.js";
import type { MediaType } from "../../../types/response.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";

/** Returns the storage adapter a new file of this type goes to. */
const checkMediaStorageForType = async (
	context: ServiceContext,
	data: { type: MediaType },
): ServiceResponse<ResolvedMediaStorageAdapter> => {
	if (context.mediaStorage.length === 0) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.media.storage.adapter.not.enabled"),
			},
			data: undefined,
		};
	}

	const adapter = selectMediaStorageAdapter(context.mediaStorage, data.type);
	if (!adapter) {
		const message = copy("server:core.media.storage.type.not.stored", {
			data: { type: data.type },
		});
		return {
			error: {
				type: "basic",
				status: 400,
				message,
				errors: { file: { code: "media_error", message } },
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: adapter,
	};
};

export default checkMediaStorageForType;
