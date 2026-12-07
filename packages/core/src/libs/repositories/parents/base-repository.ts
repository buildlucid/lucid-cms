import type { InsertObject, UpdateObject } from "kysely";
import z, { type ZodObject, type ZodType } from "zod";
import type { LucidErrorData } from "../../../exports/types.js";
import { LucidError } from "../../../utils/errors/index.js";
import type LucidDatabase from "../../db/client/lucid-database.js";
import logValidationFailure from "../../db/client/query/log-validation-failure.js";
import type {
	ResolvedTableDefinition,
	TableDefinition,
} from "../../db/client/table/definition.js";
import type { Insert, KyselyDb, LucidDb, Update } from "../../db/types.js";
import { copy } from "../../i18n/index.js";
import type {
	ExecuteMeta,
	QueryResult,
	ValidationConfigExtend,
} from "../types.js";

abstract class BaseRepository<
	Table extends keyof LucidDb,
	T extends LucidDb[Table] = LucidDb[Table],
> {
	protected readonly database: LucidDatabase;
	protected readonly db: KyselyDb;
	protected readonly dbAdapter;
	protected readonly config: ResolvedTableDefinition<Table>;
	protected readonly schema: ZodObject;
	public readonly tableName: keyof LucidDb;

	constructor(database: LucidDatabase, table: TableDefinition<Table>) {
		this.database = database;
		this.db = database.kysely;
		this.dbAdapter = database.adapter;
		let registered = database.tables.resolveDefinition(table);
		if (!registered) {
			database.registerTable(table);
			registered = database.tables.resolveDefinition(table);
		}
		if (!registered) {
			throw new LucidError({
				message: `Table metadata not found: ${String(table.name)}`,
			});
		}
		if (!registered.schema) {
			throw new LucidError({
				message: `Repositories need a table defined with defineCoreTable: ${String(table.name)}`,
			});
		}
		this.config = registered;
		this.schema = registered.schema;
		this.tableName = table.name;
	}

	/** Narrows generic repository input; the database plugin owns all encoding. */
	protected asInsertData(
		data: Partial<Insert<T>>,
	): InsertObject<LucidDb, Table> {
		return data as InsertObject<LucidDb, Table>;
	}

	/** Narrows generic repository input; the database plugin owns all encoding. */
	protected asUpdateData(
		data: Partial<Update<T>>,
	): UpdateObject<LucidDb, Table> {
		return data as UpdateObject<LucidDb, Table>;
	}

	/** Builds the validation schema for the repository query's selected mode. */
	protected createValidationSchema<V extends boolean = false>(
		config: ValidationConfigExtend<V>,
	): ZodType {
		const baseSchema = config.schema || this.schema;
		let selectSchema: ZodType;

		if (config.selectAll) {
			selectSchema = baseSchema;
		} else if (Array.isArray(config.select) && config.select.length > 0) {
			selectSchema = baseSchema.pick(
				config.select.reduce<Record<string, true>>((acc, key) => {
					acc[key] = true;
					return acc;
				}, {}),
			);
		} else {
			selectSchema = baseSchema.partial();
		}

		return this.wrapSchemaForMode(selectSchema, config.mode);
	}

	private wrapSchemaForMode(
		schema: ZodType,
		mode: "single" | "multiple" | "multiple-count" | "count",
	): ZodType {
		switch (mode) {
			case "count":
				return z
					.object({ count: z.union([z.number(), z.string()]) })
					.optional();
			case "multiple-count":
				return z.tuple([
					z.array(schema),
					z.object({ count: z.union([z.number(), z.string()]) }).optional(),
				]);
			case "multiple":
				return z.array(schema);
			case "single":
				return schema;
		}
	}

	// oxlint-disable-next-line typescript/no-explicit-any -- repository schemas are heterogeneous
	protected mergeSchema(schema?: ZodObject<any>) {
		if (!schema) return this.schema;
		return this.schema.extend(schema.shape);
	}

	/** Validates a successful managed query response when explicitly enabled. */
	protected async validateResponse<QueryData, V extends boolean = false>(
		executeResponse: Awaited<
			ReturnType<typeof this.executeQuery<QueryData | undefined>>
		>,
		config?: ValidationConfigExtend<V>,
	): Promise<QueryResult<QueryData, V>> {
		const response = executeResponse.response as QueryResult<QueryData, V>;
		if (config?.enabled !== true) return response;

		if (response.data === undefined || response.data === null) {
			return {
				error: {
					...config.defaultError,
					status: config.defaultError?.status ?? 404,
				},
				data: undefined,
			};
		}

		const validationResult = await this.createValidationSchema(
			config,
		).safeParseAsync(response.data);
		if (validationResult.success) {
			return {
				data: response.data as NonNullable<QueryData>,
				error: undefined,
			};
		}

		logValidationFailure({
			meta: executeResponse.meta,
			issues: validationResult.error.issues,
		});
		return {
			data: undefined,
			error: {
				...config.defaultError,
				message:
					config.defaultError?.message ??
					copy("server:core.errors.validation.name"),
				type: config.defaultError?.type ?? "validation",
				status: config.defaultError?.status ?? 400,
			},
		};
	}

	/** Delegates repository execution to the shared Lucid database boundary. */
	protected executeQuery<QueryData>(
		executeFn: () => Promise<QueryData>,
		config: { method: string; tableName?: string },
	): Promise<{
		response:
			| { error: LucidErrorData; data: undefined }
			| { error: undefined; data: QueryData };
		meta: ExecuteMeta;
	}> {
		return this.database.execute(executeFn, {
			method: config.method,
			tableName: config.tableName ?? String(this.tableName),
		});
	}
}

export default BaseRepository;
