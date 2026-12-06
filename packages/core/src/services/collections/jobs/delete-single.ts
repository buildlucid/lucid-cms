import z from "zod";
import registeredFields from "../../../libs/collection/custom-fields/registered-fields.js";
import buildTableName from "../../../libs/collection/helpers/build-table-name.js";
import defineJob from "../../../libs/jobs/define-job.js";
import type { JobService } from "../../../libs/jobs/types.js";
import {
	CollectionsRepository,
	DocumentReferencesRepository,
} from "../../../libs/repositories/index.js";
import { LucidError } from "../../../utils/errors/index.js";
import notifyCollection from "../../document-references/notify-collection.js";
import detachDocuments from "../../requests/helpers/detach-documents.js";

const input = z.object({ collectionKey: z.string().min(1) });

/**
 * Purges an expired collection and its documents. Rechecks removal under lock in case sync restored
 * it.
 */
const deleteCollection: JobService<z.infer<typeof input>> = async ({
	context,
	input,
}) => {
	const Collections = new CollectionsRepository(context.db);

	const lockRes = await Collections.lockForUpdate({ key: input.collectionKey });
	if (lockRes.error) return lockRes;

	const expiredRes = await Collections.selectSingle({
		select: ["key"],
		where: [
			{ key: "key", operator: "=", value: input.collectionKey },
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "true"),
			},
			{
				key: "deleted_at",
				operator: "<",
				value: new Date(
					Date.now() -
						context.config.retention.removedCollections * 24 * 60 * 60 * 1000,
				).toISOString(),
			},
		],
	});
	if (expiredRes.error) return expiredRes;
	if (!expiredRes.data) return { error: undefined, data: undefined };

	const nullified = await registeredFields.relation.nullifyReferences(context, {
		...input,
		actor: { type: "system" },
	});
	if (nullified.error) return nullified;
	const detached = await detachDocuments(context, {
		collectionKey: input.collectionKey,
	});
	if (detached.error) return detached;

	const deleteRes = await Collections.deleteSingle({
		where: [
			{
				key: "key",
				operator: "=",
				value: input.collectionKey,
			},
		],
		returning: ["key"],
		validation: {
			enabled: true,
		},
	});
	if (deleteRes.error) return deleteRes;

	const notified = await notifyCollection(context, input);
	if (notified.error) return notified;

	const table = buildTableName(
		"document",
		{ collection: input.collectionKey },
		null,
	);
	if (table.error) return table;

	const DocumentReferences = new DocumentReferencesRepository(context.db);
	const removed = await DocumentReferences.deleteCollectionTarget({
		table: table.data.name,
	});
	if (removed.error) return removed;

	return {
		error: undefined,
		data: undefined,
	};
};

export const deleteCollectionJob = defineJob({
	key: "core:delete-collection",
	version: 1,
	input,
	transaction: true,
	handler: async (args) => {
		const result = await deleteCollection(args);
		if (result.error) throw new LucidError(result.error);
	},
	describe: ({ input: { collectionKey } }) => ({ collectionKey }),
});
