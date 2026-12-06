import type {
	ErrorCopy,
	FilesystemStorageAdapterOptions,
	ResolvedMediaStorageAdapter,
	ServiceContext,
	ServiceResponse,
} from "@lucidcms/core/types";
import { ADAPTER_KEY } from "../../constants.js";

type FilesystemStorageAdapterInstance =
	ResolvedMediaStorageAdapter<FilesystemStorageAdapterOptions>;

const checkFilesystemStorageAdapter = async (
	context: ServiceContext,
	error: {
		name: ErrorCopy;
		message: ErrorCopy;
	},
): ServiceResponse<FilesystemStorageAdapterInstance> => {
	const adapter = context.mediaStorage.find(
		(candidate) => candidate.key === ADAPTER_KEY,
	);
	if (!adapter) {
		return {
			error: {
				type: "basic",
				name: error.name,
				message: error.message,
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: adapter as FilesystemStorageAdapterInstance,
	};
};

export default checkFilesystemStorageAdapter;
