import { LucidError } from "../../utils/errors/index.js";
import type CollectionDefinition from "../collection/definitions/collection/index.js";
import inferCollectionSchema from "../collection/schema/infer-schema.js";
import { translate } from "../i18n/index.js";
import type DatabaseAdapter from "./adapter-base.js";
import {
	defineRuntimeTable,
	type TableDefinition,
} from "./client/table/definition.js";
import TableRegistry from "./client/table/registry.js";
import { coreTableDefinitions } from "./tables/index.js";

export type CreateLucidTableRegistryOptions = {
	adapter: DatabaseAdapter;
	collections?: readonly CollectionDefinition[];
	/** Table metadata registered through `config.tables` at runtime. */
	tables?: readonly TableDefinition[];
};

/** Resolves core, config and collection tables once per host for reuse across connections. */
const createLucidTableRegistry = (options: CreateLucidTableRegistryOptions) => {
	const registry = new TableRegistry(options.adapter, [
		...coreTableDefinitions,
		...(options.tables ?? []),
	]);

	for (const collection of options.collections ?? []) {
		const schema = inferCollectionSchema(collection, options.adapter);
		if (schema.error) {
			throw new LucidError({
				message: translate(
					schema.error.message ?? "server:core.collections.schema.infer.failed",
				),
			});
		}

		for (const table of schema.data.tables) {
			registry.registerResolved(
				defineRuntimeTable({
					name: table.name,
					columns: table.columns,
				}),
			);
		}
	}

	return registry;
};

export default createLucidTableRegistry;
