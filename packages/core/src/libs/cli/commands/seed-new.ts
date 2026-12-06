import fs from "node:fs/promises";
import path from "node:path";
import constants from "../../../constants/constants.js";
import { getResourceDirectory } from "../../resources/get-resource-directory.js";
import cliLogger from "../logger.js";

const seedTemplate = `import { defineSeed } from "@lucidcms/core";

export default defineSeed({
	run: async ({ context }) => {
		// Add idempotent operations with context.db.query(...) here.
	},
});
`;

/** Creates a project seed file without replacing an existing seed definition. */
const seedNewCommand = async (key: string) => {
	try {
		if (!constants.seeds.keyRegex.test(key) || key.includes(":")) {
			cliLogger.error(
				`Invalid seed key "${key}". Project seed keys must only contain lowercase letters, numbers and single hyphens.`,
			);
			process.exit(1);
		}

		const directory = await getResourceDirectory("seeds");
		const filePath = path.join(directory, `${key}.ts`);

		await fs.mkdir(directory, { recursive: true });
		await fs.writeFile(filePath, seedTemplate, { flag: "wx" });

		cliLogger.success(
			"Created seed",
			cliLogger.color.cyan(path.relative(process.cwd(), filePath)),
		);
		process.exit(0);
	} catch (error) {
		cliLogger.error(
			"Failed to create seed",
			error instanceof Error ? error.message : "Unknown error",
		);
		process.exit(1);
	}
};

export default seedNewCommand;
