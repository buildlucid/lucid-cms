import { getTableNames } from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import { DocumentsRepository } from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";

/** Whether a document is in the bin and was binned before `before`, as the bin's expiry deletes only those. */
const isBinnedBefore: ServiceFn<
	[{ id: number; collectionKey: string; before: string }],
	boolean
> = async (context, data) => {
	const tableNames = await getTableNames(context, data.collectionKey);
	if (tableNames.error) return tableNames;

	const Documents = new DocumentsRepository(context.db);
	const document = await Documents.selectSingle(
		{
			select: ["id"],
			where: [
				{ key: "id", operator: "=", value: data.id },
				{
					key: "is_deleted",
					operator: "=",
					value: context.config.db.getDefault("boolean", "true"),
				},
				{ key: "is_deleted_at", operator: "<", value: data.before },
			],
		},
		{ tableName: tableNames.data.document },
	);
	if (document.error) return document;

	return { error: undefined, data: document.data !== undefined };
};

export default isBinnedBefore;
