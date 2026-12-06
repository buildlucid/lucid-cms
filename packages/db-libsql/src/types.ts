import type {
	DatabaseAdapterCreator,
	DatabaseAdapterFactory,
	DatabaseAdapterOptionsFactory,
} from "@lucidcms/core/types";
import type { LibsqlAdapter } from "./index.js";
import type { LibsqlDialectConfig } from "./lib/kysely-libsql.js";

/** libSQL URL, authentication and client options. */
export type LibsqlAdapterOptions = LibsqlDialectConfig;
export type AdapterOptionsType = LibsqlAdapterOptions;

export type LibsqlAdapterCreator = {
	(): DatabaseAdapterFactory<LibsqlAdapter>;
	(config: LibsqlDialectConfig): LibsqlAdapter;
	(config: LibsqlAdapterOptionsFactory): DatabaseAdapterFactory<LibsqlAdapter>;
} & DatabaseAdapterCreator<LibsqlAdapter>;

export type LibsqlAdapterOptionsFactory =
	DatabaseAdapterOptionsFactory<LibsqlDialectConfig>;
