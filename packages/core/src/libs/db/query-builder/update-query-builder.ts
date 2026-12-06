import type { UpdateQueryBuilder } from "kysely";
import type { LucidDb } from "../types.js";
import type { QueryBuilderWhere } from "./index.js";

const updateQueryBuilder = <
	UT extends keyof LucidDb,
	Table extends keyof LucidDb,
	O,
>(
	query: UpdateQueryBuilder<LucidDb, UT, Table, O>,
	where: QueryBuilderWhere<Table>,
) => {
	let kyselyQuery = query;

	for (const { key, operator, value, condition } of where) {
		const shouldApply =
			typeof condition === "function" ? condition() : condition;
		if (shouldApply === false) continue;

		kyselyQuery = kyselyQuery.where(key, operator, value);
	}

	return kyselyQuery;
};

export default updateQueryBuilder;
