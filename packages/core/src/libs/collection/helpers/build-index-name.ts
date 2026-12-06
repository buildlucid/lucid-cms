import constants from "../../../constants/constants.js";
import toSafeTableName from "./to-safe-table-name.js";

/**
 * Names collection indexes from their table and columns. The reserved prefix lets migrations
 * recognize indexes they can remove.
 */
const buildIndexName = (props: {
	tableName: string;
	columns: string[];
	tableNameByteLimit: number | null;
}) => {
	const safeName = toSafeTableName(
		`idx_${[props.tableName, ...props.columns].join(constants.db.nameSeparator)}`,
		props.tableNameByteLimit,
	);

	return safeName.name;
};

export default buildIndexName;
