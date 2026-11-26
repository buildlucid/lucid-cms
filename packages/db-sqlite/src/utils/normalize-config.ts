import Database from "better-sqlite3";
import type { SqliteDialectConfig } from "kysely";
import type { SQLiteAdapterOptions } from "../types.js";
import cacheStatements from "./cache-statements.js";

export const DEFAULT_SQLITE_DATABASE = "./db.sqlite";

const normalizeSQLiteConfig = (
	config: SQLiteAdapterOptions = {},
): SqliteDialectConfig => {
	const database = config.database ?? DEFAULT_SQLITE_DATABASE;

	return {
		...config,
		database:
			typeof database === "string"
				? async () => cacheStatements(new Database(database))
				: database,
	};
};

export default normalizeSQLiteConfig;
