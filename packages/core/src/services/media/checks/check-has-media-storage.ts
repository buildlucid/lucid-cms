import { copy } from "../../../libs/i18n/index.js";
import type { ResolvedMediaStorageAdapter } from "../../../libs/media-storage/types.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";

/** Returns the storage adapter holding a stored file, by the adapter key saved with it. */
const checkHasMediaStorage = async (
	context: ServiceContext,
	data: { adapterKey: string },
): ServiceResponse<ResolvedMediaStorageAdapter> => {
	if (context.mediaStorage.length === 0) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.config.error.name"),
				message: copy(
					"server:core.media.storage.adapter.not.configured.message",
				),
				status: 500,
			},
			data: undefined,
		};
	}

	const adapter = context.mediaStorage.find(
		(candidate) => candidate.key === data.adapterKey,
	);
	if (!adapter) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.config.error.name"),
				message: copy("server:core.media.storage.adapter.missing", {
					data: { adapter: data.adapterKey },
				}),
				status: 500,
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: adapter,
	};
};

export default checkHasMediaStorage;
