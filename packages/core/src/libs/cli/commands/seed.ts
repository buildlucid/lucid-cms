import select from "@inquirer/select";
import { LucidError } from "../../../utils/errors/index.js";
import cliLogger from "../logger.js";
import runPrompt from "../services/run-prompt.js";
import runTaskCommand from "../services/run-task-command.js";
import type { TaskServerOptions } from "../services/start-task-server.js";

/** Lists every project and plugin seed without opening a database connection. */
export const seedListCommand = (options?: TaskServerOptions) =>
	runTaskCommand(
		"Failed to list seeds",
		async (run) => {
			const keys = await run("seed:list", {});
			if (keys.length === 0) {
				cliLogger.info("No seeds are registered");
				return 0;
			}

			cliLogger.info(`Found ${keys.length} registered seed(s)`);
			for (const key of keys) {
				cliLogger.log(cliLogger.color.cyan(key), {
					indent: 2,
					symbol: "child",
				});
			}
			return 0;
		},
		options,
	);

/** Runs the seed with the given key, every seed with `--all`, or one picked from a list in a terminal, in the runtime. */
const seedCommand = (
	seedKey?: string,
	options?: { all?: boolean } & TaskServerOptions,
) =>
	runTaskCommand(
		"Seed failed",
		async (run, elapsed) => {
			if (seedKey && options?.all) {
				throw new LucidError({
					message: "Specify either a seed key or --all, not both.",
				});
			}
			if (!seedKey && !options?.all && !process.stdin.isTTY) {
				throw new LucidError({
					message:
						"There's no terminal to pick a seed in. Give the key of the seed to run, or re-run with --all to run every seed.",
				});
			}

			let keys = seedKey ? [seedKey] : [];
			if (!seedKey) {
				const available = await run("seed:list", {});
				if (available.length === 0) {
					cliLogger.info("No seeds are registered");
					return 0;
				}

				keys = options?.all
					? available
					: [
							await runPrompt((output) =>
								select(
									{
										message: "Select a seed to run:",
										choices: available.map((key) => ({
											name: key,
											value: key,
										})),
									},
									{ output },
								),
							),
						];
			}

			const { seeded } = await run("seed", { keys });

			cliLogger.log(
				cliLogger.createBadge("LUCID CMS"),
				`${seeded} seed(s) completed`,
				cliLogger.color.green("successfully"),
				"in",
				cliLogger.color.green(cliLogger.formatMilliseconds(elapsed())),
				{ spaceAfter: true, spaceBefore: true },
			);
			return 0;
		},
		options,
	);

export default seedCommand;
