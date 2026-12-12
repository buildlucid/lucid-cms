import { isIPv6 } from "node:net";
import type { Plugin, ViteDevServer } from "vite";
import constants from "../../constants/constants.js";
import cliLogger from "../cli/logger.js";
import { startLoggerBuffering, stopLoggerBuffering } from "../logger/index.js";
import createTaskClient from "./create-task-client.js";
import runMigrateTask from "./run-migrate-task.js";
import type { LucidPluginProps } from "./types.js";
import writeRuntimeLog from "./write-runtime-log.js";

/** Builds the dev server's origin from its listening address, for requests the plugin sends to itself. */
const getOrigin = (server: ViteDevServer) => {
	const address = server.httpServer?.address();
	if (!address || typeof address === "string") return undefined;

	const protocol = server.config.server.https ? "https" : "http";

	// A wildcard address answers on loopback too, while a specific interface only answers on its own address.
	const host =
		address.address === "0.0.0.0" || address.address === "::"
			? "localhost"
			: address.address;
	return `${protocol}://${isIPv6(host) ? `[${host}]` : host}:${address.port}`;
};

/**
 * Waits for startup restarts, then migrates before serving requests and reports `onReady`.
 * Flushes logs after startup output. Closing the server cancels migrations and prompts.
 * Middleware hosts run their own migrations.
 */
const lucidDevPlugin = (
	props: LucidPluginProps & { onReady: (ready: boolean) => void },
): Plugin => {
	/** Tracks the active server when a host reuses this plugin across restarts. */
	let latestServer: ViteDevServer | undefined;

	return {
		name: "lucid:dev",
		apply: "serve",
		configureServer(server) {
			latestServer = server;
			for (const environment of Object.values(server.environments)) {
				if (environment.config.consumer !== "server") continue;
				environment.hot.on(constants.dev.logEvent, writeRuntimeLog);
			}

			// Keep cancellation per server because Vite configures the replacement before closing its predecessor.
			const startup = new AbortController();

			let markReady: (ready: boolean) => void = () => {};
			const ready = new Promise<boolean>((resolve) => {
				markReady = (value) => {
					resolve(value);
					if (startup.signal.aborted && latestServer !== server) return;
					props.onReady(value);
				};
			});

			server.middlewares.use(async (request, response, next) => {
				if (request.headers[constants.dev.taskTokenHeader]) return next();
				if (await ready) return next();

				response.statusCode = 503;
				response.setHeader("Content-Type", "text/plain; charset=utf-8");
				response.end(
					"Lucid's migrations did not complete. Check the terminal, then save a file to retry.",
				);
			});

			const httpServer = server.httpServer;
			if (!httpServer) {
				markReady(true);
				return;
			}

			httpServer.once("close", () => {
				startup.abort();
				markReady(false);
			});

			// Let the replacement flush the shared log buffer.
			startLoggerBuffering();
			void ready.then(() => {
				if (startup.signal.aborted) return;
				setTimeout(() => void stopLoggerBuffering());
			});

			/** Plugins may restart the server during `listen`. */
			let listenCall: Promise<ViteDevServer> | undefined;

			/** Runs migrations through the server's task route. */
			const migrate = () => {
				if (startup.signal.aborted) return;

				const origin = getOrigin(server);
				if (!origin) {
					markReady(false);
					return;
				}

				runMigrateTask(
					createTaskClient({
						origin,
						token: props.token,
						signal: startup.signal,
					}),
					{ quiet: true },
					startup.signal,
				)
					.then((result) => result.status === "complete")
					.catch((error: unknown) => {
						// Suppress errors from shutdown cancellation.
						if (startup.signal.aborted) return false;

						cliLogger.errorInstance(
							error instanceof Error ? error : new Error(String(error)),
							"Migrations failed",
						);
						return false;
					})
					.then(markReady);
			};

			httpServer.once("listening", () => {
				// Wait for `listen` to finish so plugin-triggered restarts complete before migration.
				void Promise.resolve(listenCall).then(migrate, () => {});
			});

			// Wrap `listen` after other plugins finish configuring the server.
			return () => {
				const listen = server.listen.bind(server);
				server.listen = (...args) => {
					listenCall = listen(...args);
					// Settle startup on listen failure even if no close event fires.
					listenCall.catch(() => markReady(false));
					return listenCall;
				};
			};
		},
	};
};

export default lucidDevPlugin;
