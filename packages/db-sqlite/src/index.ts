import path from "node:path";
import {
	createDatabaseAdapterCreator,
	DatabaseAdapter,
} from "@lucidcms/core/extension";
import type {
	DatabaseConfig,
	DatabaseConnection,
	DatabaseLimits,
	EnvironmentVariables,
	InferredColumn,
	InferredForeignKey,
	InferredIndex,
	InferredTable,
	KyselyDB,
	LucidDB,
	OnDelete,
	OnUpdate,
} from "@lucidcms/core/types";
import { type ColumnDataType, Kysely, SqliteDialect, sql } from "kysely";
import { jsonArrayFrom } from "kysely/helpers/sqlite";
import packageJson from "../package.json" with { type: "json" };
import type {
	SQLiteAdapterCreator,
	SQLiteAdapterOptions,
	SQLiteAdapterOptionsFactory,
} from "./types.js";
import createSQLiteAdapter from "./utils/create-adapter.js";
import formatDefaultValue from "./utils/format-default-value.js";
import formatOnDelete from "./utils/format-on-delete.js";
import formatOnUpdate from "./utils/format-on-update.js";
import formatType from "./utils/format-type.js";
import normalizeSQLiteConfig, {
	DEFAULT_SQLITE_DATABASE,
} from "./utils/normalize-config.js";

/** Database adapter for SQLite. Prefer the sqlite factory in project config. */
export class SQLiteAdapter extends DatabaseAdapter {
	readonly #options: SQLiteAdapterOptions | SQLiteAdapterOptionsFactory;
	readonly limits: DatabaseLimits = { maxQueryParameters: 32_766 };
	readonly package = {
		name: packageJson.name,
		version: packageJson.version,
	};
	constructor(
		options: SQLiteAdapterOptions | SQLiteAdapterOptionsFactory = {},
	) {
		super("sqlite");
		this.#options = options;
	}

	async connect(env: EnvironmentVariables = {}): Promise<DatabaseConnection> {
		const options =
			typeof this.#options === "function"
				? await this.#options(env)
				: this.#options;
		const client = new Kysely<LucidDB>({
			dialect: new SqliteDialect(normalizeSQLiteConfig(options)),
		});

		try {
			await sql`PRAGMA journal_mode = WAL`.execute(client);
			await sql`PRAGMA foreign_keys = ON`.execute(client);
			await sql`PRAGMA synchronous = NORMAL`.execute(client);
			await sql`PRAGMA cache_size = -2000`.execute(client);
			await sql`PRAGMA temp_store = MEMORY`.execute(client);
		} catch (error) {
			await client.destroy();
			throw error;
		}

		return {
			client,
			destroy: () => client.destroy(),
		};
	}
	/** The database file, resolved from the working directory as SQLite opens it, unless it's in memory or temporary. */
	async localFiles(env: EnvironmentVariables = {}): Promise<string[]> {
		const options =
			typeof this.#options === "function"
				? await this.#options(env)
				: this.#options;
		const database = options.database ?? DEFAULT_SQLITE_DATABASE;
		if (typeof database !== "string") return [];
		if (database === "" || database === ":memory:") return [];

		return [path.resolve(database)];
	}
	get jsonArrayFrom() {
		return jsonArrayFrom;
	}
	get config(): DatabaseConfig {
		return {
			tableNameByteLimit: null,
			support: {
				alterColumn: false,
				transaction: true,
				sharedRowLocks: false,
				multipleAlterTables: false,
				boolean: false,
				autoIncrement: true,
			},
			dataTypes: {
				primary: "integer",
				integer: "integer",
				bigint: "integer",
				real: "real",
				boolean: "integer",
				json: "json",
				text: "text",
				timestamp: "timestamp",
				char: "text",
				varchar: "text",
			},
			defaults: {
				timestamp: {
					//* Match the ISO timestamps Lucid writes so text comparisons sort correctly.
					now: "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
				},
				boolean: {
					true: 1,
					false: 0,
				},
			},
			caseInsensitiveLikeOperator: "like" as const,
		};
	}
	async inferSchema(client: KyselyDB): Promise<InferredTable[]> {
		const [res, indexRes] = await Promise.all([
			sql<{
				table_name: string;
				name: string;
				type: ColumnDataType;
				notnull: number;
				dflt_value: string | null;
				pk: number;
				fk_table?: string;
				fk_id?: number;
				fk_seq?: number;
				fk_count?: number;
				fk_column?: string;
				fk_on_update?: OnUpdate;
				fk_on_delete?: OnDelete;
				is_unique: boolean;
			}>`
	                WITH RECURSIVE
	                tables AS (
	                    SELECT name as table_name
	                    FROM sqlite_master
	                    WHERE type='table'
	                        AND name NOT LIKE 'sqlite_%'
	                ),
	                table_info AS (
	                    SELECT
	                        tables.table_name,
	                        p.*
	                    FROM tables
	                    CROSS JOIN pragma_table_info(tables.table_name) as p
	                ),
	                foreign_keys AS (
	                    SELECT
	                        tables.table_name,
	                        fk.'from' as column_name,
	                        fk.id as constraint_id,
	                        fk.seq as seq,
	                        count(*) OVER (PARTITION BY tables.table_name, fk.id) as column_count,
	                        fk.'table' as referenced_table,
	                        fk.'to' as referenced_column,
	                        fk.'on_update' as on_update,
	                        fk.'on_delete' as on_delete
	                    FROM tables
	                    CROSS JOIN pragma_foreign_key_list(tables.table_name) as fk
	                ),
	                unique_constraints AS (
	                    SELECT
	                        tables.table_name,
	                        idx.name as index_name,
	                        idx.'unique' as is_unique,
	                        info.name as column_name
	                    FROM tables
	                    CROSS JOIN pragma_index_list(tables.table_name) as idx
	                    CROSS JOIN pragma_index_info(idx.name) as info
	                    WHERE idx.'unique' = 1
	                )
	                SELECT
	                    t.*,
	                    fk.referenced_table as fk_table,
	                    fk.constraint_id as fk_id,
	                    fk.seq as fk_seq,
	                    fk.column_count as fk_count,
	                    fk.referenced_column as fk_column,
	                    fk.on_update as fk_on_update,
	                    fk.on_delete as fk_on_delete,
	                    CASE WHEN uc.column_name IS NOT NULL THEN 1 ELSE 0 END as is_unique
	                FROM table_info t
	                LEFT JOIN foreign_keys fk ON
	                    t.table_name = fk.table_name AND
	                    t.name = fk.column_name
	                LEFT JOIN unique_constraints uc ON
	                    t.table_name = uc.table_name AND
	                    t.name = uc.column_name
	            `.execute(client),
			sql<{
				table_name: string;
				index_name: string;
				is_unique: number;
				seqno: number;
				column_name: string;
			}>`
	                WITH RECURSIVE
	                tables AS (
	                    SELECT name as table_name
	                    FROM sqlite_master
	                    WHERE type='table'
	                        AND name NOT LIKE 'sqlite_%'
	                ),
	                indexes AS (
	                    SELECT
	                        tables.table_name,
	                        idx.name as index_name,
	                        idx.'unique' as is_unique
	                    FROM tables
	                    CROSS JOIN pragma_index_list(tables.table_name) as idx
	                    WHERE idx.origin = 'c'
	                        AND idx.name NOT LIKE 'sqlite_%'
	                )
	                SELECT
	                    indexes.table_name,
	                    indexes.index_name,
	                    indexes.is_unique,
	                    info.seqno,
	                    info.name as column_name
	                FROM indexes
	                CROSS JOIN pragma_index_info(indexes.index_name) as info
	                ORDER BY indexes.table_name, indexes.index_name, info.seqno
	            `.execute(client),
		]);

		const tableMap = new Map<string, InferredTable>();
		const foreignKeyMap = new Map<string, InferredForeignKey>();

		for (const row of res.rows) {
			let table = tableMap.get(row.table_name);
			if (!table) {
				table = {
					name: row.table_name,
					columns: [],
				};
				tableMap.set(row.table_name, table);
			}

			table.columns.push({
				name: row.name,
				type: formatType(row.type),
				nullable: !row.notnull,
				default: formatDefaultValue(formatType(row.type), row.dflt_value),
				primary: Boolean(row.pk),
				unique: Boolean(row.is_unique),
				foreignKey:
					row.fk_table && row.fk_column && Number(row.fk_count) === 1
						? {
								table: row.fk_table,
								column: row.fk_column,
								onUpdate: formatOnUpdate(row.fk_on_update),
								onDelete: formatOnDelete(row.fk_on_delete),
							}
						: undefined,
			} satisfies InferredColumn);

			if (
				row.fk_table &&
				row.fk_column &&
				row.fk_id !== undefined &&
				row.fk_seq !== undefined &&
				Number(row.fk_count) > 1
			) {
				const key = `${row.table_name}.${row.fk_id}`;
				let foreignKey = foreignKeyMap.get(key);
				if (!foreignKey) {
					foreignKey = {
						columns: [],
						table: row.fk_table,
						references: [],
						onUpdate: formatOnUpdate(row.fk_on_update),
						onDelete: formatOnDelete(row.fk_on_delete),
					};
					foreignKeyMap.set(key, foreignKey);
					table.foreignKeys = [...(table.foreignKeys ?? []), foreignKey];
				}

				foreignKey.columns[row.fk_seq] = row.name;
				foreignKey.references[row.fk_seq] = row.fk_column;
			}
		}

		const indexMap = new Map<string, InferredIndex>();

		for (const row of indexRes.rows) {
			const table = tableMap.get(row.table_name);
			if (!table) continue;

			const key = `${row.table_name}.${row.index_name}`;
			let index = indexMap.get(key);
			if (!index) {
				index = {
					name: row.index_name,
					columns: [],
					unique: Boolean(row.is_unique),
				};
				indexMap.set(key, index);
				table.indexes = [...(table.indexes ?? []), index];
			}

			index.columns[row.seqno] = row.column_name;
		}

		return Array.from(tableMap.values());
	}
	async dropAllTables(connection: DatabaseConnection): Promise<void> {
		const { client } = connection;
		const schema = await this.inferSchema(client);

		//* fk enforcement is disabled while dropping - core tables contain circular
		//* references (eg. users <-> media) that no drop order can satisfy
		await sql`PRAGMA foreign_keys = OFF`.execute(client);
		try {
			for (const table of schema) {
				await sql`DROP TABLE IF EXISTS ${sql.table(table.name)}`.execute(
					client,
				);
			}
		} finally {
			await sql`PRAGMA foreign_keys = ON`.execute(client);
		}
	}
	formatDefaultValue(type: ColumnDataType, value: unknown): unknown {
		//* SQLite requires parentheses around expression defaults.
		if (type === "timestamp" && typeof value === "string") {
			return sql.raw(`(${value})`);
		}
		if (typeof value === "object" && value !== null) {
			return JSON.stringify(value);
		}
		return value;
	}
}

/** Uses a local SQLite file. With no options, opens ./db.sqlite. Pass a database path or an environment callback for custom settings. */
export const sqlite = createDatabaseAdapterCreator(createSQLiteAdapter, {
	adapter: "sqlite",
	resolve: () => new SQLiteAdapter(),
}) as SQLiteAdapterCreator;
