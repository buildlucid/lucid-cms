import type { InferredColumn } from "../../../exports/types.js";
import type { CollectionSchemaColumn } from "../../../libs/collection/schema/types.js";

/** Normalizes columns inferred from collection fields or supplied by the database adapter. */
const normalizeColumn = (
	column: CollectionSchemaColumn | InferredColumn,
	source: CollectionSchemaColumn["source"],
): CollectionSchemaColumn => {
	return {
		source: source,
		name: column.name,
		canAutoRemove:
			"canAutoRemove" in column ? (column.canAutoRemove ?? true) : true,
		type: column.type,
		nullable: column.nullable ?? false,
		default: column.default ?? null,
		foreignKey: column.foreignKey
			? {
					table: column.foreignKey.table,
					column: column.foreignKey.column,
					onDelete: column.foreignKey.onDelete ?? "no action",
					onUpdate: column.foreignKey.onUpdate ?? "no action",
				}
			: undefined,
		unique: column.unique ?? false,
		primary: column.primary ?? false,
	};
};

export default normalizeColumn;
