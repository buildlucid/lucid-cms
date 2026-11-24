import { definePlugin, logger } from "@lucidcms/core";
import type { LucidPluginDefinition } from "@lucidcms/core/types";
import settingsBeforeUpsert from "./collections/settings-before-upsert.js";
import settingsCollection from "./collections/settings.js";
import { PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import pruneRecords from "./jobs/prune-records.js";
import recordsMigration from "./migrations/1789300000000-cookies-consent-records.js";
import recordsRoute from "./routes/records.js";
import settingsRoute from "./routes/settings.js";
import parsePluginOptions from "./services/parse-plugin-options.js";
import cookiesToolkit from "./toolkit/index.js";
import type { CookiePluginOptions } from "./types.js";

/** Adds a cookie settings singleton and, optionally, a private consent log. */
const cookies = (given?: CookiePluginOptions): LucidPluginDefinition => {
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
			draft.collections.push(settingsCollection(options));
			draft.hooks.push({
				service: "documents",
				event: "beforeUpsert",
				handler: settingsBeforeUpsert,
			});
			draft.http.routes.push(settingsRoute(options));

			if (options.recording !== false) {
				draft.migrations.push({
					name: "1789300000000-cookies-consent-records",
					migration: recordsMigration,
				});
				draft.jobs.push(pruneRecords(options.recording.retentionDays));
				draft.http.routes.push(recordsRoute(options.recording));
			}
		},
	});
};

export default cookies;
