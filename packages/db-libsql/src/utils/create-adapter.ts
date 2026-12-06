import { createDatabaseAdapterFactory } from "@lucidcms/core/extension";
import type { DatabaseAdapterFactory } from "@lucidcms/core/types";
import { LibsqlAdapter } from "../index.js";
import type { LibsqlDialectConfig } from "../lib/kysely-libsql.js";
import type { LibsqlAdapterOptionsFactory } from "../types.js";

const createLibsqlAdapter = (
	config?: LibsqlDialectConfig | LibsqlAdapterOptionsFactory,
): LibsqlAdapter | DatabaseAdapterFactory<LibsqlAdapter> => {
	if (config === undefined) {
		return createDatabaseAdapterFactory({
			adapter: "libsql",
			resolve: () => new LibsqlAdapter(),
		});
	}

	if (typeof config === "function") {
		return createDatabaseAdapterFactory({
			adapter: "libsql",
			resolve: () => new LibsqlAdapter(config),
		});
	}

	return new LibsqlAdapter(config);
};

export default createLibsqlAdapter;
