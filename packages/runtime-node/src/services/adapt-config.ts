import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import {
	builtAssets,
	getBuildPaths,
	publicFiles,
	shouldServeAdminShell,
} from "@lucidcms/core/runtime";
import type {
	LucidConfigDefinition,
	LucidConfigDefinitionMeta,
	RuntimeAdaptConfig,
} from "@lucidcms/core/types";
import { compress } from "hono/compress";

const COMPRESSED_CONTENT_TYPE = /^\s*(?:application\/json|text\/html)\b/i;

/** Returns a config definition with runtime-specific setup. The original project configure callback still runs last. */
const adaptConfig: RuntimeAdaptConfig = (
	definition: LucidConfigDefinition,
	meta?: LucidConfigDefinitionMeta,
) => {
	return {
		...definition,
		configure: (draft) => {
			if (meta?.emailTemplates) {
				draft.email.templates = {
					...draft.email.templates,
					...Object.fromEntries(
						Object.entries(meta.emailTemplates).map(([key, value]) => [
							key,
							value.html,
						]),
					),
				};
			}

			// A host serves its own public files, and during development Vite serves them from source, so only builds
			// served by Lucid read them from the build output.
			if (meta?.host || meta?.admin === "development") {
				definition.configure?.(draft);
				return;
			}

			draft.http.extensions.push({
				name: "runtime-node:compression",
				phase: "beforeMiddleware",
				register: (app) => {
					// Compress JSON and HTML on demand. Media keeps strong ETags.
					app.use(compress({ contentTypeFilter: COMPRESSED_CONTENT_TYPE }));
				},
			});
			draft.http.extensions.push({
				name: "runtime-node:static-assets",
				phase: "afterSetup",
				register: async (app, config) => {
					const paths = getBuildPaths(config);
					const servePublicAssets = serveStatic({
						precompressed: true,
						rewriteRequestPath: (path) => {
							const relativeClientDist = relative(
								process.cwd(),
								paths.publicDist,
							);
							return `${relativeClientDist}${path}`;
						},
						onFound: (_path, c) => {
							c.header(
								"Cache-Control",
								c.req.path.startsWith(builtAssets.path)
									? builtAssets.cacheControl
									: publicFiles.cacheControl,
							);
						},
					});

					app.use("/*", servePublicAssets);

					// `content` role deployments don't build the admin.
					if (config.role === "content") return;

					app.get("/admin/*", (c, next) => {
						if (!shouldServeAdminShell(c.req.path, c.req.method)) return next();
						return c.html(readFileSync(paths.spaDistHtml, "utf-8"));
					});
				},
			});

			definition.configure?.(draft);
		},
	};
};

export default adaptConfig;
