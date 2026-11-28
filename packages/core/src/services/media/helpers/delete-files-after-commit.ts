import constants from "../../../constants/constants.js";
import logger from "../../../libs/logger/index.js";
import type { ServiceContext } from "../../../utils/services/types.js";

/**
 * Deletes replaced files and cleared variants after commit to preserve files on rollback, each
 * through the adapter holding it. Logs deletion failures, leaving unused files.
 */
const deleteFilesAfterCommit = async (
	context: ServiceContext,
	files: Array<{ key: string; adapterKey: string }>,
) => {
	if (files.length === 0) return;

	await context.db.afterCommit(async () => {
		const keysByAdapter = Map.groupBy(files, (file) => file.adapterKey);

		await Promise.all(
			Array.from(keysByAdapter, async ([adapterKey, held]) => {
				const keys = held.map((file) => file.key);
				const storage = context.mediaStorage.find(
					(adapter) => adapter.key === adapterKey,
				);
				const deleted = storage
					? await storage.deleteMultiple(context, { keys })
					: undefined;
				if (!storage || deleted?.error) {
					logger.warn({
						message: "Media files couldn't be removed from storage",
						scope: constants.logScopes.lucid,
						data: {
							adapter: adapterKey,
							keys,
							reason: deleted?.error?.message ?? "adapter not configured",
						},
					});
				}
			}),
		);
	});
};

export default deleteFilesAfterCommit;
