import z, { type ZodType, type ZodUnknown } from "zod";
import type DatabaseAdapter from "../adapter-base.js";
import {
	type CoreTableDefinitionInput,
	defineTable,
	type TableDefinition,
	type TableDefinitionOptions,
} from "../client/table/definition.js";
import type { LucidDb, Select } from "../types.js";

type ColumnSchemas<Row extends object> = {
	[Column in Extract<keyof Row, string>]-?: {
		/** Validates this column in repository responses. */
		schema: ZodType<Select<Row>[Column] | null | undefined> | ZodUnknown;
	};
};

type CoreTableInput<Name extends keyof LucidDb> =
	CoreTableDefinitionInput<Name> & {
		columns: Name extends `lucid_document__${string}`
			? Partial<ColumnSchemas<LucidDb[Name]>>
			: ColumnSchemas<LucidDb[Name]>;
		/** Computed or joined results that repositories select. */
		results?: Record<string, { schema: ZodType }>;
	};

/**
 * Defines one of Lucid's own tables with a Zod schema for every column and joined result.
 * Core repositories validate their responses with these schemas. Projects and plugins use
 * `defineTable`, which takes no schemas.
 */
const defineCoreTable = <const Name extends keyof LucidDb>(
	name: Name,
	definition:
		| CoreTableInput<Name>
		| ((adapter: DatabaseAdapter) => CoreTableInput<Name>),
	options?: TableDefinitionOptions,
): TableDefinition<Name> => ({
	name,
	resolve(adapter) {
		const input =
			typeof definition === "function" ? definition(adapter) : definition;
		const shape: Record<string, ZodType> = {};

		for (const [columnName, column] of Object.entries(input.columns) as Array<
			[string, { schema: ZodType } | undefined]
		>) {
			if (column) shape[columnName] = column.schema;
		}
		for (const [resultName, result] of Object.entries(input.results ?? {})) {
			shape[resultName] = result.schema;
		}

		return {
			...defineTable(name, input, options).resolve(adapter),
			schema: z.object(shape),
		};
	},
});

export default defineCoreTable;
