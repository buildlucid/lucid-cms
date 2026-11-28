import type {
	ErrorCopy,
	FileSystemStorageAdapterOptions,
	ResolvedMediaStorageAdapter,
	ServiceContext,
	ServiceResponse,
} from "@lucidcms/core/types";

type FileSystemStorageAdapterInstance =
	ResolvedMediaStorageAdapter<FileSystemStorageAdapterOptions>;

const checkFileSystemStorageAdapter = async (
	context: ServiceContext,
	error: {
		name: ErrorCopy;
		message: ErrorCopy;
	},
): ServiceResponse<FileSystemStorageAdapterInstance> => {
	const adapter = context.mediaStorage.find(
		(candidate) => candidate.key === "file-system",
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
		data: adapter as FileSystemStorageAdapterInstance,
	};
};

export default checkFileSystemStorageAdapter;
