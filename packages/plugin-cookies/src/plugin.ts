import { definePlugin, logger } from "@lucidcms/core";
import type { LucidPluginDefinition } from "@lucidcms/core/types";
import exportRecordsConfig from "./admin/components/ExportRecords/config.js";
import settingsBeforeUpsert from "./collections/settings-before-upsert.js";
import settingsCollection from "./collections/settings.js";
import { PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import pruneRecords from "./jobs/prune-records.js";
import recordsMigration from "./migrations/1789300000000-cookies-consent-records.js";
import exportRoute from "./routes/export.js";
import previewRoutes from "./routes/preview.js";
import recordsRoute from "./routes/records.js";
import settingsRoute from "./routes/settings.js";
import parsePluginOptions from "./services/parse-plugin-options.js";
import cookiesToolkit from "./toolkit/index.js";
import type { CookiesPluginOptions } from "./types.js";

/**
 * Adds the cookie settings editors fill in, with a preview of the banner and preferences, the
 * routes and toolkit websites read them from and, optionally, a private consent log people can
 * export.
 */
const cookies = (given?: CookiesPluginOptions): LucidPluginDefinition => {
	const options = parsePluginOptions(given);

	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		sources: { translations: ["@lucidcms/cookies/translations"] },
		toolkit: cookiesToolkit(options),
		checkCompatibility: ({ config }) => {
			const { recording } = options;
			//* limits count in the KV store, and the default one counts nothing
			if (
				recording !== false &&
				recording.enabled &&
				recording.rateLimit !== false &&
				!config.kv?.adapter
			) {
				logger.warn({
					scope: PLUGIN_KEY,
					message:
						"Cookie consent recording isn't rate limited without a KV adapter. Add one, or set the cookies plugin's recording.rateLimit to false if something in front of Lucid limits this route.",
				});
			}
		},
		configure: (draft) => {
			const { recording } = options;

			draft.collections.push(settingsCollection(options, { url: draft.url }));
			draft.hooks.push({
				service: "documents",
				event: "beforeUpsert",
				handler: settingsBeforeUpsert,
			});
			draft.http.routes.push(settingsRoute(options), ...previewRoutes());

			if (recording !== false) {
				draft.migrations.push({
					name: "1789300000000-cookies-consent-records",
					migration: recordsMigration,
				});
				//* kept with `enabled: false`, so records already made still expire and export
				draft.jobs.push(pruneRecords(recording.retentionDays));
				draft.http.routes.push(exportRoute());
				draft.admin.slots.push(exportRecordsConfig(recording.retentionDays));
				if (recording.enabled) {
					draft.http.routes.push(recordsRoute(recording));
				}
			}
		},
	});
};

export default cookies;
