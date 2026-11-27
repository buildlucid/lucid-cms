import constants from "../../constants/constants.js";
import type { ServiceContext } from "../../utils/services/types.js";
import type LucidDatabase from "../db/client/lucid-database.js";
import logger from "../logger/index.js";

/** Batches pending tags by transaction. */
const pendingTags = new WeakMap<LucidDatabase, Set<string>>();

/**
 * Purges collected tags after commit so the cache cannot refill from uncommitted state.
 * Logs purge failures. Cached responses then expire by TTL.
 */
const purgeSharedCache = async (context: ServiceContext, tags: string[]) => {
	const sharedCache = context.runtimeContext?.sharedCache;
	if (!sharedCache || tags.length === 0) return;

	const pending = pendingTags.get(context.db);
	if (pending) {
		for (const tag of tags) pending.add(tag);
		return;
	}

	const batch = new Set(tags);
	if (context.db.isTransaction) pendingTags.set(context.db, batch);

	await context.db.afterCommit(async () => {
		pendingTags.delete(context.db);
		try {
			await sharedCache.purge([...batch]);
		} catch (error) {
			logger.error({
				message: "The shared cache didn't purge changed responses",
				scope: constants.logScopes.lucid,
				data: { tags: [...batch] },
				error,
			});
		}
	});
};

export default purgeSharedCache;
