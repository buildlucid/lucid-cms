import constants from "../../constants/constants.js";
import { LucidError } from "../../utils/errors/index.js";
import { migrationSchema } from "../config/definition-schemas.js";
import collectResourceModules from "../resources/collect-resource-modules.js";
import type { ExternalMigration, MigrationDefinition } from "./types.js";

//* a fixed width timestamp keeps lexicographic order in line with creation order
const validateMigrationKey = (key: string, origin: string) => {
	if (!constants.db.externalMigrationKeyRegex.test(key)) {
		throw new LucidError({
			message: `Invalid migration key "${key}". Migration keys must start with a 13 digit timestamp followed by lowercase letters, numbers, hyphens and underscores, eg. "1751400000000-example". Use the "migrate:new" command to create one.`,
			data: { origin },
		});
	}
};

/** Validates imported migration files and inline definitions, returning the migrations by key. */
const collectExternalMigrations = (props: {
	definitions: MigrationDefinition[];
	modules: Array<{ path: string; module: { default?: unknown } }>;
}): Record<string, ExternalMigration> =>
	collectResourceModules({
		label: "migration",
		helper: "defineMigration",
		schema: migrationSchema,
		validateKey: validateMigrationKey,
		modules: props.modules,
		definitions: props.definitions.map(({ key, migration }) => ({
			key,
			value: migration,
		})),
	});

export default collectExternalMigrations;
