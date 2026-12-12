import { EventEmitter } from "node:events";
import type { Connect, ViteDevServer } from "vite";
import { beforeEach, expect, test, vi } from "vitest";
import lucidDevPlugin from "./lucid-dev-plugin.js";
import runMigrateTask from "./run-migrate-task.js";
import type { LucidPluginProps } from "./types.js";

vi.mock("../logger/index.js", () => ({
	startLoggerBuffering: vi.fn(),
	stopLoggerBuffering: vi.fn(async () => {}),
}));
vi.mock("./run-migrate-task.js", () => ({
	default: vi.fn(async () => ({ status: "complete" })),
}));

beforeEach(() => {
	vi.clearAllMocks();
});

/** Test server that waits for close unless the test overrides `listen`. */
const createServer = () => {
	let middleware: Connect.NextHandleFunction | undefined;
	const httpServer = Object.assign(new EventEmitter(), {
		address: () => ({ address: "127.0.0.1", port: 6543 }),
	});
	const server = {
		config: { server: {} },
		environments: {},
		middlewares: {
			use: (handler: Connect.NextHandleFunction) => {
				middleware = handler;
			},
		},
		httpServer,
		listen: async () => server,
	};
	return {
		server: server as unknown as ViteDevServer,
		httpServer,
		close: () => httpServer.emit("close"),
		/** Sends a request through Lucid's readiness check, resolving with its status, or `next` once it passes. */
		request: () =>
			new Promise<number | "next">((resolve) => {
				const response = {
					statusCode: 200,
					setHeader: () => {},
					end: () => resolve(response.statusCode),
				};
				middleware?.(
					{ headers: {} } as Connect.IncomingMessage,
					response as never,
					() => resolve("next"),
				);
			}),
	};
};

/** Runs Vite server hooks and spies on `onReady`. */
const createPlugin = () => {
	const onReady = vi.fn();
	const plugin = lucidDevPlugin({
		onReady,
		token: "token",
	} as unknown as LucidPluginProps & { onReady: typeof onReady });
	const configureServer = plugin.configureServer;
	if (typeof configureServer !== "function") {
		throw new Error("Missing configureServer");
	}

	return {
		onReady,
		setUp: async (server: ViteDevServer) => {
			const finish = await configureServer.call({} as never, server);
			if (finish) await finish();
		},
	};
};

test("a server closed for a replacement that reuses the plugin leaves startup to the replacement", async () => {
	const { onReady, setUp } = createPlugin();
	const previous = createServer();
	const replacement = createServer();
	// Vite configures the replacement before it closes the server it replaces.
	await setUp(previous.server);
	await setUp(replacement.server);
	previous.close();

	expect(await previous.request()).toBe(503);
	const replacementResult = await Promise.race([
		replacement.request(),
		new Promise((resolve) => setTimeout(() => resolve("waiting"), 20)),
	]);
	expect(replacementResult).toBe("waiting");

	// Hosts waiting on `onReady` need the replacement's migration result.
	expect(onReady).not.toHaveBeenCalled();
	replacement.httpServer.emit("listening");
	await vi.waitFor(() => {
		expect(onReady).toHaveBeenCalledExactlyOnceWith(true);
	});
});

test("a server that listens and stays runs its migrations", async () => {
	const { onReady, setUp } = createPlugin();
	const { server, httpServer } = createServer();
	server.listen = async () => {
		await Promise.resolve();
		httpServer.emit("listening");
		return server;
	};
	await setUp(server);

	await server.listen();

	await vi.waitFor(() => {
		expect(onReady).toHaveBeenCalledExactlyOnceWith(true);
	});
	expect(runMigrateTask).toHaveBeenCalledOnce();
});

test("a server replaced while it listens leaves migrations to its replacement", async () => {
	const { onReady, setUp } = createPlugin();
	const { server, httpServer, close } = createServer();
	// Simulate the restart triggered by a tunnel opening during `listen`.
	server.listen = async () => {
		await Promise.resolve();
		httpServer.emit("listening");
		await new Promise((resolve) => setTimeout(resolve));
		close();
		return server;
	};
	await setUp(server);

	await server.listen();
	await new Promise((resolve) => setTimeout(resolve));

	expect(runMigrateTask).not.toHaveBeenCalled();
	expect(onReady).toHaveBeenCalledExactlyOnceWith(false);
});

test("a server that fails to listen ends its startup", async () => {
	const { onReady, setUp } = createPlugin();
	const { server } = createServer();
	server.listen = async () => {
		throw new Error("listen EADDRNOTAVAIL");
	};
	await setUp(server);

	await expect(server.listen()).rejects.toThrow("EADDRNOTAVAIL");

	expect(onReady).toHaveBeenCalledExactlyOnceWith(false);
});
