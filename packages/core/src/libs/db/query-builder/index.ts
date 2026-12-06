import type {
	ComparisonOperatorExpression,
	OperandValueExpressionOrList,
	ReferenceExpression,
} from "kysely";
import type { LucidDb } from "../types.js";
import deleteQueryBuilder from "./delete-query-builder.js";
import queryBuilder from "./query-builder.js";
import selectQueryBuilder from "./select-query-builder.js";
import updateQueryBuilder from "./update-query-builder.js";

export type QueryBuilderWhere<Table extends keyof LucidDb> = Array<{
	key: ReferenceExpression<LucidDb, Table>;
	operator: ComparisonOperatorExpression;
	value: OperandValueExpressionOrList<LucidDb, Table, keyof Table>;
	/** Skips this where clause when false, useful for optional service filters. */
	condition?: boolean | (() => boolean);
}>;

export default {
	main: queryBuilder,
	delete: deleteQueryBuilder,
	select: selectQueryBuilder,
	update: updateQueryBuilder,
};
