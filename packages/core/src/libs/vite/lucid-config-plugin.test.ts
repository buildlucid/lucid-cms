// @vitest-environment node

import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, normalizePath, resolveConfig } from "vite";
import { expect, test } from "vitest";
import lucidConfigPlugin from "./lucid-config-plugin.js";

test("serves only files pages import or plugins register, and never the database adapter's files, those named after them or Vite's defaults", async () => {
	const root = await realpath(
		await mkdtemp(path.join(tmpdir(), "lucid-config-")),
	);
	for (const file of [
		"cms.sqlite3",
		"cms.sqlite3-wal",
		".env",
		"page.txt",
		"lucid.config.ts",
	]) {
		await writeFile(path.join(root, file), file);
	}
	const project = {
		env: {},
		config: {
			build: { outDir: path.join(root, "dist") },
			db: { localFiles: async () => [path.join(root, "cms.sqlite3")] },
		},
	};
	const server = await createServer({
		root,
		configFile: false,
		logLevel: "silent",
		plugins: [
			lucidConfigPlugin({
				project: project as never,
				token: "token",
				ready: Promise.resolve(true),
				startMessage: "Starting",
				listen: { port: 0 },
			}),
		],
	});
	try {
		await server.listen();
		const address = server.httpServer?.address();
		if (!address || typeof address === "string") {
			throw new Error("Expected the server to listen on a port.");
		}
		const status = async (file: string) =>
			(await fetch(`http://localhost:${address.port}/${file}`)).status;

		expect(await status("lucid.config.ts")).toBe(403);
		expect(await status("page.txt")).toBe(403);

		// Registered files are served, though deny rules still win.
		for (const file of ["page.txt", "cms.sqlite3", ".env"]) {
			server.environments.client.addSafeModule(
				normalizePath(path.join(root, file)),
			);
		}
		expect(await status("page.txt")).toBe(200);
		expect(await status("cms.sqlite3")).toBe(403);
		expect(await status("cms.sqlite3-wal")).toBe(403);
		expect(await status(".env")).toBe(403);

		// Setting `deny` replaces Vite's defaults, so the plugin's copy of them must keep up with Vite.
		const defaults = await resolveConfig(
			{ root, configFile: false, logLevel: "silent" },
			"serve",
		);
		expect(server.config.server.fs.deny).toEqual(
			expect.arrayContaining(defaults.server.fs.deny),
		);
	} finally {
		await server.close();
		await rm(root, { recursive: true, force: true });
	}
});
