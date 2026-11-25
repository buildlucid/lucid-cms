import {
	defineContentApiRoute,
	formatAPIResponse,
	LucidError,
} from "@lucidcms/core";
import { SETTINGS_PATH } from "../constants.js";
import { settingsInputSchema } from "../schema/settings.js";
import getSettings from "../services/get-settings.js";
import type { ResolvedCookieOptions } from "../services/parse-plugin-options.js";

/** The public route other frontends read the banner's settings from, in the versions websites are given. */
const settingsRoute = (options: ResolvedCookieOptions) =>
	defineContentApiRoute({
		method: "get",
		path: SETTINGS_PATH,
		access: { type: "public" },
		schema: { query: settingsInputSchema },
		openAPI: {
			summary: "Get public cookie settings",
			tags: ["cookies-plugin"],
		},
		handler: async ({ context, hono, input, toolkit }) => {
			const settings = await getSettings(context, {
				options,
				input: input.query,
				publicOnly: true,
				documents: toolkit.documents,
			});
			if (settings.error) throw new LucidError(settings.error);

			return hono.json(formatAPIResponse(hono, { data: settings.data }));
		},
	});

export default settingsRoute;
