import type {
	DatabaseAdapterCreator,
	DatabaseAdapterFactory,
	DatabaseAdapterOptionsFactory,
} from "@lucidcms/core/types";
import type { SqliteDialectConfig } from "kysely";
import type { SqliteAdapter } from "./index.js";

/** SQLite connection options accepted by the sqlite factory. */
export type SqliteAdapterOptions = Omit<SqliteDialectConfig, "database"> & {
	/** SQLite file path, native database or database factory. Defaults to ./db.sqlite. */
	database?: SqliteDialectConfig["database"] | string;
};

export type SqliteAdapterOptionsFactory =
	DatabaseAdapterOptionsFactory<SqliteAdapterOptions>;

export type SqliteAdapterCreator = {
	(config?: SqliteAdapterOptions): SqliteAdapter;
	(config: SqliteAdapterOptionsFactory): DatabaseAdapterFactory<SqliteAdapter>;
} & DatabaseAdapterCreator<SqliteAdapter>;
