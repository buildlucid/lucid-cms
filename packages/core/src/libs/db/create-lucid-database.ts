import LucidDatabase from "./client/lucid-database.js";
import type TableRegistry from "./client/table/registry.js";
import createLucidTableRegistry, {
	type CreateLucidTableRegistryOptions,
} from "./create-lucid-table-registry.js";
import type { KyselyDb } from "./types.js";

export type CreateLucidDatabaseOptions = {
	client: KyselyDb;
} & (
	| (CreateLucidTableRegistryOptions & { registry?: never })
	| {
			adapter: CreateLucidTableRegistryOptions["adapter"];
			/** A registry already resolved for this adapter. */
			registry: TableRegistry;
	  }
);

/** Creates a Lucid database with every core and generated collection table. */
const createLucidDatabase = (options: CreateLucidDatabaseOptions) =>
	LucidDatabase.create({
		client: options.client,
		adapter: options.adapter,
		registry: options.registry ?? createLucidTableRegistry(options),
	});

export default createLucidDatabase;
