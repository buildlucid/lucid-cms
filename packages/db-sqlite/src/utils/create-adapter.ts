import { createDatabaseAdapterFactory } from "@lucidcms/core/extension";
import type { DatabaseAdapterFactory } from "@lucidcms/core/types";
import { SqliteAdapter } from "../index.js";
import type {
	SqliteAdapterOptions,
	SqliteAdapterOptionsFactory,
} from "../types.js";

const createSqliteAdapter = (
	config?: SqliteAdapterOptions | SqliteAdapterOptionsFactory,
): SqliteAdapter | DatabaseAdapterFactory<SqliteAdapter> => {
	if (typeof config === "function") {
		return createDatabaseAdapterFactory({
			adapter: "sqlite",
			resolve: () => new SqliteAdapter(config),
		});
	}

	return new SqliteAdapter(config);
};

export default createSqliteAdapter;
