import { randomUUID } from "node:crypto";
import path from "node:path";
import {
	adminEntry,
	adminPreviewPlugin,
	createAdminVite,
} from "@lucidcms/admin/build";
import { convertPathToPattern } from "tinyglobby";
import { normalizePath, type Plugin, type PluginOption } from "vite";
import { LucidError } from "../../utils/errors/index.js";
import createAdminClientConfig from "../admin/create-client-config.js";
import getConfigPath from "../config/get-config-path.js";
import loadPluginClis from "../plugins/load-plugin-clis.js";
import assertNoHost from "./assert-no-host.js";
import emptyClientEntryPlugin from "./empty-client-entry-plugin.js";
import loadPluginVite from "./load-plugin-vite.js";
import loadProject from "./load-project.js";
import lucidBuildPlugin from "./lucid-build-plugin.js";
import lucidConfigPlugin from "./lucid-config-plugin.js";
import lucidDevPlugin from "./lucid-dev-plugin.js";
import lucidHostedPlugin from "./lucid-hosted-plugin.js";
import lucidPreparePlugin from "./lucid-prepare-plugin.js";
import publicAssetsPlugin from "./public-assets-plugin.js";
import type { LucidViteOptions } from "./types.js";

/**
 * Loads config, generates types, builds admin assets, adds plugin Vite integrations and runs runtime migrations, with `lucidcms` owning standalone Vite config and framework `host` integrations such as Astro owning their servers.
 *
 * @example
 * ```ts
 * updateConfig({
 *   vite: { plugins: [lucid({ host: "astro" })] },
 * });
 * ```
 */
const lucid = async (options?: LucidViteOptions): Promise<PluginOption[]> => {
	const configPath = path.resolve(
		options?.configPath ?? getConfigPath(process.cwd()),
	);
	const { project, integration } = await loadProject(configPath, options?.mode);
	// A framework serving the project calls `lucid({ host })` itself, so Lucid's own commands don't run it.
	if (!options?.host) await assertNoHost(project.projectRoot);

	const clis = await loadPluginClis(project.config, project.projectRoot);
	const pluginVite = await loadPluginVite({ project, clis });

	// Authenticates task requests to the server, from the plugin and Lucid's CLI, for this server instance only.
	const token = randomUUID();

	const admin = createAdminVite({
		configPath,
		admin: project.config.admin,
		clientConfig: createAdminClientConfig(project.config),
	});

	const host = options?.host;
	if (host && !integration.hosted) {
		throw new LucidError({
			message: `The "${project.adapter.key}" runtime can't run inside the "${host}" host.`,
		});
	}
	if (options?.tunnel && !integration.tunnelUrl) {
		throw new LucidError({
			message: `The "${project.adapter.key}" runtime can't share the dev server through a tunnel.`,
		});
	}
	const props = { project, token, host };

	/** The admin's plugins. `content` role deployments don't serve the admin, so get only the preview script sites they serve load, with an empty client entry for their own builds. */
	const getClientPlugins = (): Plugin[] => {
		if (options?.admin === false) return [];
		if (project.config.role === "content") {
			return [
				...(host ? [] : [emptyClientEntryPlugin()]),
				adminPreviewPlugin(),
			];
		}

		// A host's build sets the client's inputs itself, so it builds the admin apart and Lucid only serves it in development.
		if (host) {
			return [
				...admin.plugins
					.filter((plugin) => plugin.apply !== "build")
					.map((plugin): Plugin => ({ ...plugin, apply: "serve" })),
				{
					name: "lucid:admin-scan",
					apply: "serve",
					// Hosts such as Astro name their own source as the client's scan entries, so the admin's dependencies would
					// otherwise be found as it first loads, each reloading the page. Entries replace Vite's scan of the build's
					// inputs, so they're only added beside a host's own, and as a glob pattern, as Vite reads them.
					configEnvironment: {
						order: "post",
						handler: (name, config) => {
							if (name !== "client" || !config.optimizeDeps?.entries) return;
							return {
								// Forward slashes first, as the Windows conversion keeps a backslash before `@`, as in a scoped package.
								optimizeDeps: {
									entries: [convertPathToPattern(normalizePath(adminEntry))],
								},
							};
						},
					},
				},
			];
		}

		return admin.plugins;
	};

	const ready = Promise.withResolvers<boolean>();

	return [
		lucidConfigPlugin({
			...props,
			ready: ready.promise,
			startMessage: integration.startMessage ?? "Starting the server",
			devLinks: integration.devLinks,
			tunnelUrl: integration.tunnelUrl,
			listen: integration.listen?.(project.adapter),
		}),
		...(options?.prepare === false
			? []
			: [lucidPreparePlugin({ ...props, clis })]),
		lucidDevPlugin({ ...props, onReady: ready.resolve }),
		publicAssetsPlugin(project.resources.files.public),
		lucidBuildPlugin({
			...props,
			pluginModules: pluginVite.flatMap(({ key, module }) =>
				module ? [{ key, module }] : [],
			),
			renderAdminDocument: admin.renderDevDocument,
			adminDocument: options?.adminDocument,
		}),
		...getClientPlugins(),
		...pluginVite.flatMap(({ plugins }) => plugins ?? []),
		// Vite awaits and flattens plugin promises, so integrations may set themselves up asynchronously. A host owns the
		// server, so the runtime adds its hosted plugins around the host's server instead of its own.
		...(host && integration.hosted
			? [
					lucidHostedPlugin({ project, module: integration.hosted.module }),
					integration.hosted.plugins(project, {
						serverEntry: options?.serverEntry,
						workerEntry: options?.workerEntry,
					}),
				]
			: [
					integration.plugins(project, {
						remote: options?.remote,
						preview: options?.preview,
						tunnel: options?.tunnel,
					}),
				]),
	];
};

export default lucid;
