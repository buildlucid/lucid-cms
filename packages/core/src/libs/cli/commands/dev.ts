import path from "node:path";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import getConfigPath from "../../config/get-config-path.js";
import {
	startLoggerBuffering,
	stopLoggerBuffering,
} from "../../logger/index.js";
import createCommandTelemetryReporter, {
	type CommandTelemetryReporter,
} from "../../telemetry/command-reporter.js";
import findLucidViteApi from "../../vite/find-lucid-vite-api.js";
import type { LucidViteApi } from "../../vite/types.js";
import cliLogger from "../logger.js";
import createViteConfig from "../services/create-vite-config.js";
import {
	clearDevScreen,
	getServerUrl,
	logRestart,
	logServerReady,
} from "../services/server-logger.js";
import updateAvailable from "../services/update-available.js";
import watchProject from "../services/watch-project.js";
import cliSpinner from "../spinner.js";

const warnMigrationsIncomplete = () => {
	cliLogger.warn(
		"Lucid answers requests with an error until its migrations complete. Fix the problem above, then save a file to retry.",
	);
};

/** Starts Lucid in the runtime's Vite environment, refreshing plugins, config and resources on every restart while keeping the running server if its replacement fails. */
const devCommand = async (options?: {
	watch?: string;
	clearScreen?: boolean;
	remote?: boolean;
	tunnel?: boolean;
}) => {
	const commandStartedAt = Date.now();
	const watchPaths = options?.watch ? [path.resolve(options.watch)] : [];
	let server: ViteDevServer | undefined;
	let telemetryReporter: CommandTelemetryReporter | undefined;
	let changedFile: string | undefined;
	/** Why the next restart happens, such as a changed file, for its spinner and result line. */
	let restartReason: string | undefined;
	let restarting: Promise<void> | undefined;
	let closing = false;
	/** Startup restarts share the initial banner until the server is ready. */
	let started = false;
	/** Latest restart the startup banner needs to await. */
	let startupRestart: Promise<void> | undefined;

	// A save can emit several events, so restarts wait briefly for them to settle, and edits made during a restart lead
	// to one more restart with the latest files.
	const requestRestart = (file: string) => {
		if (closing) return;

		changedFile = file;

		restarting ??= (async () => {
			await new Promise((resolve) => setTimeout(resolve, 100));

			while (changedFile && server && !closing) {
				const next = changedFile;
				changedFile = undefined;

				if (options?.clearScreen !== false) clearDevScreen();
				restartReason = `${path.relative(process.cwd(), next)} changed`;
				await server.restart();
			}
		})()
			.catch((error: unknown) => {
				if (error instanceof Error) {
					cliLogger.errorInstance(error, "Failed to restart the server");
				} else {
					cliLogger.error("Failed to restart the server", "Unknown error");
				}
			})
			.finally(() => {
				restarting = undefined;
			});
	};

	const shutdown = async () => {
		// The first signal waits for a restart to finish, which may hang on its migrations, so a second exits straight away.
		if (closing) process.exit(130);
		closing = true;

		await restarting;
		cliSpinner.stop();
		await server?.close();
		process.exit(0);
	};

	/** Gives `shutdown` sole control of stop signals to prevent early exits from runtimes such as Miniflare, whose cleanup still runs through server closure and process exit hooks. */
	const ownShutdownSignals = () => {
		for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
			process.removeAllListeners(signal);
			process.on(signal, shutdown);
		}
	};

	/** Set up on every server Vite creates, so restarts it or other plugins start get the same treatment. */
	const cliPlugin: Plugin = {
		name: "lucid:cli-dev",
		// Show the runtime startup message after project loading only for the first server, preserving restart messages.
		configResolved(config) {
			if (!server) {
				cliSpinner.start(findLucidViteApi(config.plugins).startMessage);
			}
		},
		configureServer(created) {
			const api = findLucidViteApi(created.config.plugins);
			watchProject(created, {
				inputs: [
					api.project.configPath,
					...api.project.configDependencies,
					...api.project.resources.watch,
					...watchPaths,
				],
				onChange: requestRestart,
			});

			const restart = created.restart.bind(created);
			/** Refreshes Lucid plugins in the shared config for the next restart. */
			const replacePlugins = () => {
				// Reuse the original tunnel across restarts.
				const { plugins = [] } = createViteConfig({
					configPath: api.project.configPath,
					mode: "development",
					remote: options?.remote,
				});
				// Observe plugin rejections until Vite reads the plugins.
				void Promise.allSettled(plugins);
				created.config.inlineConfig.plugins = [...plugins, cliPlugin];
			};

			created.restart = async (forceOptimize) => {
				const reason = restartReason;
				restartReason = undefined;

				if (!started) {
					replacePlugins();
					startupRestart = restart(forceOptimize);
					await startupRestart;
					ownShutdownSignals();
					return;
				}

				const elapsed = cliLogger.startTimer();
				cliSpinner.start(
					reason ? `${reason}, restarting` : "Restarting the server",
				);

				// The new server's logs follow the restart line, as the first server's follow the banner.
				startLoggerBuffering();
				try {
					replacePlugins();
					await restart(forceOptimize);
				} catch (error) {
					cliSpinner.stop();
					await stopLoggerBuffering();
					throw error;
				}

				ownShutdownSignals();

				// Vite copies the new server onto the running one, so `server` holds the result.
				const next = server && findLucidViteApi(server.config.plugins);
				if (!next || next === api) {
					cliSpinner.stop();
					cliLogger.info(
						"The last working server is still running. Save a file to retry.",
					);
					await stopLoggerBuffering();
					return;
				}

				cliSpinner.start("Running migrations");
				const ready = await next.ready;
				cliSpinner.stop();

				const time = cliLogger.formatMilliseconds(elapsed());
				logRestart(
					reason
						? `${reason}, restarted in ${time}`
						: `Server restarted in ${time}`,
				);

				await stopLoggerBuffering();
				if (!ready) warnMigrationsIncomplete();
			};
		},
	};

	try {
		const elapsed = cliLogger.startTimer();
		const inlineConfig = createViteConfig({
			configPath: getConfigPath(process.cwd()),
			mode: "development",
			remote: options?.remote,
			tunnel: options?.tunnel,
		});
		inlineConfig.plugins = [...(inlineConfig.plugins ?? []), cliPlugin];

		// Runtime logs from starting up follow the banner rather than interrupting it.
		startLoggerBuffering();
		cliSpinner.start("Loading project");
		server = await createServer(inlineConfig);
		ownShutdownSignals();

		const { project } = findLucidViteApi(server.config.plugins);
		const packageUpdates = updateAvailable({
			config: project.config,
			runtimeContext: project.runtimeContext,
		}).catch(() => undefined);
		telemetryReporter = createCommandTelemetryReporter({
			config: project.config,
			env: project.env,
			runtimeContext: project.runtimeContext,
			projectRoot: project.projectRoot,
			command: "dev",
			startedAt: commandStartedAt,
		});

		await server.listen();
		cliSpinner.start("Running migrations");
		// Await the active server's migrations. A replaced server settles `ready` when it closes.
		let api: LucidViteApi;
		let migrated: boolean;
		let awaited: Promise<void> | undefined;
		do {
			awaited = startupRestart;
			await Promise.allSettled([restarting, awaited]);
			api = findLucidViteApi(server.config.plugins);
			migrated = await api.ready;
		} while (!closing && (restarting || startupRestart !== awaited));
		if (closing) return;
		if (!server.httpServer?.listening) {
			throw new Error("The server stopped listening while it started.");
		}
		started = true;

		const url = getServerUrl(server.resolvedUrls, server.httpServer.address());
		logServerReady({
			url,
			config: api.project.config,
			apiDocs: api.project.config.http.docs.enabled,
			tunnelUrl: options?.tunnel ? api.tunnelUrl?.(server) : undefined,
			links: api.devLinks?.(url),
			heading: "Development server ready",
			elapsed: elapsed(),
		});

		await stopLoggerBuffering();
		if (!migrated) warnMigrationsIncomplete();

		void telemetryReporter.report({
			outcome: "succeeded",
			stage: "server_listen",
		});
		void packageUpdates.then((update) => update?.renderUpdateBox());
	} catch (error) {
		cliSpinner.stop();
		await server?.close();
		await stopLoggerBuffering();

		if (error instanceof Error) {
			cliLogger.errorInstance(error, "Failed to start the server");
		} else {
			cliLogger.error("Failed to start the server", "Unknown error");
		}

		await telemetryReporter?.report({
			outcome: "failed",
			stage: "runtime_initialization",
		});
		process.exit(1);
	}
};

export default devCommand;
