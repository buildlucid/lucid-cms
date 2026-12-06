import constants from "../../constants/constants.js";
import type { ServiceContext } from "../../utils/services/types.js";
import type LucidDatabase from "../db/client/lucid-database.js";
import logger from "../logger/index.js";
import getSharedCaches from "./get-shared-caches.js";

type PendingPurge = {
	tags: Set<string>;
	covered: Map<string, { limit: number; tags: Set<string> }>;
};

/** Batches pending purges by outermost transaction, savepoints included. */
const pendingPurges = new WeakMap<LucidDatabase, PendingPurge>();

/** Use the broader tag if it is already queued or its covered tags exceed their limit. */
const resolveTags = (pending: PendingPurge) => {
	const tags = new Set(pending.tags);
	for (const [broader, covered] of pending.covered) {
		if (tags.has(broader) || covered.tags.size > covered.limit) {
			tags.add(broader);
		} else {
			for (const tag of covered.tags) tags.add(tag);
		}
	}
	return [...tags];
};

/**
 * Batches shared-cache purges until commit so refills see committed data.
 * Use coveredBy to replace a group of tags once it exceeds its limit.
 * Failed purges are logged. Cached responses expire by TTL.
 */
const purgeSharedCache = async (
	context: ServiceContext,
	tags: string[],
	options?: { coveredBy: string; limit: number },
) => {
	const sharedCaches = getSharedCaches(context);
	if (sharedCaches.length === 0 || tags.length === 0) return;

	const db = context.db.rootTransaction;
	const existing = pendingPurges.get(db);
	const pending = existing ?? { tags: new Set(), covered: new Map() };
	if (options) {
		const covered = pending.covered.get(options.coveredBy) ?? {
			limit: options.limit,
			tags: new Set(),
		};
		for (const added of tags) covered.tags.add(added);
		pending.covered.set(options.coveredBy, covered);
	} else {
		for (const added of tags) pending.tags.add(added);
	}
	if (existing) return;
	if (db.isTransaction) pendingPurges.set(db, pending);

	//* the purge runs once the transaction has ended, so caches get a context outside it
	const committed = { ...context, db: context.db.outsideTransaction };
	await db.afterCommit(async () => {
		pendingPurges.delete(db);
		const purged = resolveTags(pending);
		await Promise.all(
			sharedCaches.map(async (sharedCache) => {
				try {
					await sharedCache.purge(committed, { tags: purged });
				} catch (error) {
					logger.error({
						message: "The shared cache didn't purge changed responses",
						scope: constants.logScopes.lucid,
						data: { tags: purged },
						error,
					});
				}
			}),
		);
	});
};

export default purgeSharedCache;
