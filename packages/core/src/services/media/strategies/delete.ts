import type { ServiceFn } from "../../../utils/services/types.js";
import adjustStorageUsage from "../adjust-storage-usage.js";
import checkHasMediaStorage from "../checks/check-has-media-storage.js";
import deleteFilesAfterCommit from "../helpers/delete-files-after-commit.js";

/**
 * Deletes a file and its variants after commit. All owning adapters must be
 * configured so their files can still be found after the records are removed.
 */
const deleteObject: ServiceFn<
	[
		{
			file: { key: string; adapterKey: string; size: number };
			processed: Array<{ key: string; adapterKey: string; size: number }>;
		},
	],
	undefined
> = async (context, data) => {
	const files = [...data.processed, data.file];
	for (const adapterKey of new Set(files.map((file) => file.adapterKey))) {
		const storageRes = await checkHasMediaStorage(context, { adapterKey });
		if (storageRes.error) return storageRes;
	}

	const updateStorageRes = await adjustStorageUsage(context, {
		delta: -files.reduce((sum, file) => sum + file.size, 0),
		min: 0,
	});
	if (updateStorageRes.error) return updateStorageRes;

	await deleteFilesAfterCommit(context, files);

	return {
		error: undefined,
		data: undefined,
	};
};

export default deleteObject;
