import type { ColumnDataType } from "kysely";
import type { ZodObject } from "zod";
import type { FilterOperator } from "../../../../types/query-params.js";
import { LucidError } from "../../../../utils/errors/index.js";
import type DatabaseAdapter from "../../adapter-base.js";
import type { DatabaseConfig, LucidDb, Select } from "../../types.js";
import { codecs } from "../codecs/index.js";
import type { DatabaseCodec } from "../codecs/types.js";

export type LogicalDataType = keyof DatabaseConfig["dataTypes"];

/** Map public filter and sort names to database columns. */
export type TableQueryDefinition = {
	/** Public filter keys mapped to column names. */
	filters?: Record<string, string>;
	/** Public sort keys mapped to column names. */
	sorts?: Record<string, string>;
	/** Default filter operators keyed by filter name. */
	operators?: Record<string, FilterOperator>;
};

export type TableColumnDefinition<Decoded = unknown> = {
	/** Portable column type that the active database adapter will resolve. */
	type: LogicalDataType;
	/** Arguments for parameterized data types such as varchar and char. */
	args?: readonly unknown[];
	/** Overrides the built-in codec selected for the logical data type. */
	codec?: DatabaseCodec<Decoded>;
};

type TableColumnsDefinition<Row extends object> = {
	[Column in Extract<keyof Row, string>]-?: TableColumnDefinition<
		Select<Row>[Column]
	>;
};

/** Columns and optional query mappings for a table. */
export type TableDefinitionInput<
	Row extends object,
	PartialColumns extends boolean = false,
> = {
	/** Portable data types and codecs for each column. */
	columns: PartialColumns extends true
		? Partial<TableColumnsDefinition<Row>>
		: TableColumnsDefinition<Row>;
	/** Public filter and sort mappings. */
	query?: TableQueryDefinition;
};

export type TableDefinitionOptions = {
	/** Matches runtime-generated table names represented by a LucidDb pattern key. */
	matches?: (tableName: string) => boolean;
	/** Pattern definitions with a lower order are resolved first, so more specific patterns go lower. Defaults to 0. */
	order?: number;
};

export type ResolvedTableColumn = Omit<
	TableColumnDefinition,
	"type" | "codec"
> & {
	/** Present when the column was declared with a portable Lucid type. */
	type?: LogicalDataType;
	dataType: ColumnDataType;
	codec: DatabaseCodec;
};

export type ResolvedTableQueryConfig = {
	tableKeys: {
		/** Public filter keys mapped to column names. */
		filters?: Record<string, string>;
		/** Public sort keys mapped to column names. */
		sorts?: Record<string, string>;
	};
	/** Default filter operators keyed by filter name. */
	operators?: Record<string, FilterOperator>;
};

export type ResolvedTableDefinition<Name extends string = string> = {
	name: Name;
	columns: Readonly<Record<string, ResolvedTableColumn>>;
	/** Row schema that core repositories validate responses with. Only `defineCoreTable` sets it. */
	schema?: ZodObject;
	/** Public filter and sort mappings. */
	query?: TableQueryDefinition;
	queryConfig: ResolvedTableQueryConfig;
	matches?: (tableName: string) => boolean;
	order: number;
};

/** A registered table definition. Describes queries without creating or migrating the table. */
export type TableDefinition<Name extends string = string> = {
	name: Name;
	resolve(adapter: DatabaseAdapter): ResolvedTableDefinition<Name>;
};

const resolveCodec = (
	type: LogicalDataType | undefined,
	dataType: ColumnDataType,
): DatabaseCodec => {
	if (type === "json" || dataType === "json" || dataType === "jsonb") {
		return codecs.json;
	}
	if (type === "boolean" || dataType === "boolean") return codecs.boolean;
	if (
		type === "integer" ||
		dataType === "integer" ||
		dataType === "smallint" ||
		dataType === "bigint"
	) {
		return codecs.integer;
	}
	return codecs.identity;
};

const resolveDataType = (
	adapter: DatabaseAdapter,
	column: TableColumnDefinition,
): ColumnDataType => adapter.getDataType(column.type, ...(column.args ?? []));

export type CoreTableDefinitionInput<Name extends keyof LucidDb> =
	TableDefinitionInput<
		LucidDb[Name],
		Name extends `lucid_document__${string}` ? true : false
	>;

type AnyTableDefinitionInput = {
	columns: Readonly<Record<string, TableColumnDefinition | undefined>>;
	/** Public filter and sort mappings. */
	query?: TableQueryDefinition;
};

type ExplicitTableDefinitionInput<Row extends object> = [Row] extends [never]
	? never
	: TableDefinitionInput<NoInfer<Row>>;

/**
 * Describes a table so Lucid can encode, decode and filter its queries
 * consistently across database adapters. Add it to `config.tables`. This does not create
 * the table.
 *
 * @example
 * type EventRow = {
 * 	id: number;
 * 	payload: Record<string, unknown>;
 * };
 *
 * const eventsTable = defineTable<EventRow>("plugin_events", {
 * 	columns: {
 * 		id: { type: "primary" },
 * 		payload: { type: "json" },
 * 	},
 * });
 */
export function defineTable<const Name extends keyof LucidDb>(
	name: Name,
	definition:
		| CoreTableDefinitionInput<Name>
		| ((adapter: DatabaseAdapter) => CoreTableDefinitionInput<Name>),
	options?: TableDefinitionOptions,
): TableDefinition<Name>;
export function defineTable<
	Row extends object = never,
	const Name extends string = string,
>(
	name: Name,
	definition:
		| ExplicitTableDefinitionInput<Row>
		| ((adapter: DatabaseAdapter) => ExplicitTableDefinitionInput<Row>),
	options?: TableDefinitionOptions,
): TableDefinition<Name>;
export function defineTable(
	name: string,
	definition:
		| AnyTableDefinitionInput
		| ((adapter: DatabaseAdapter) => AnyTableDefinitionInput),
	options: TableDefinitionOptions = {},
): TableDefinition {
	if (name.trim().length === 0) {
		throw new LucidError({
			message: "Table definitions require a non-empty name.",
		});
	}

	return {
		name,
		resolve(adapter) {
			const input =
				typeof definition === "function" ? definition(adapter) : definition;
			const columns: Record<string, ResolvedTableColumn> = {};

			for (const [columnName, column] of Object.entries(input.columns) as Array<
				[string, TableColumnDefinition | undefined]
			>) {
				if (!column) continue;
				const dataType = resolveDataType(adapter, column);
				columns[columnName] = {
					...column,
					dataType,
					codec: column.codec ?? resolveCodec(column.type, dataType),
				};
			}

			return {
				name,
				columns,
				query: input.query,
				queryConfig: {
					tableKeys: {
						filters: input.query?.filters,
						sorts: input.query?.sorts,
					},
					operators: input.query?.operators,
				},
				matches: options.matches,
				order: options.order ?? 0,
			};
		},
	};
}

/** Builds query metadata for a generated collection table. */
export const defineRuntimeTable = (props: {
	name: string;
	columns: ReadonlyArray<{
		name: string;
		type: ColumnDataType;
		logicalType?: LogicalDataType;
		codec?: DatabaseCodec;
	}>;
}): ResolvedTableDefinition => {
	const columns: Record<string, ResolvedTableColumn> = {};

	for (const column of props.columns) {
		const codec = column.codec ?? resolveCodec(column.logicalType, column.type);
		columns[column.name] = {
			...(column.logicalType ? { type: column.logicalType } : {}),
			dataType: column.type,
			codec,
		};
	}

	return {
		name: props.name,
		columns,
		queryConfig: { tableKeys: {} },
		order: Number.MIN_SAFE_INTEGER,
	};
};
