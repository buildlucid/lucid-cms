import constants from "../../constants/constants.js";
import { LucidError } from "../../utils/errors/index.js";
import { seedSchema } from "../config/definition-schemas.js";
import collectResourceModules from "../resources/collect-resource-modules.js";
import type { Seed, SeedDefinition } from "./types.js";

const validateSeedKey = (key: string, origin: string) => {
	if (!constants.seeds.keyRegex.test(key)) {
		throw new LucidError({
			message: `Invalid seed key "${key}". Seed keys may contain lowercase letters, numbers and single hyphens, with optional colon-delimited namespaces such as "pages:example".`,
			data: { origin },
		});
	}
};

/** Validates imported seed files and inline definitions into seeds by key. */
const collectSeeds = (props: {
	definitions: SeedDefinition[];
	modules: Array<{ path: string; module: { default?: unknown } }>;
}): Record<string, Seed> =>
	collectResourceModules({
		label: "seed",
		helper: "defineSeed",
		schema: seedSchema,
		validateKey: validateSeedKey,
		modules: props.modules,
		definitions: props.definitions.map(({ key, seed }) => ({
			key,
			value: seed,
		})),
	});

export default collectSeeds;
