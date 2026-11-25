import { copy } from "@lucidcms/core";
import type { ServiceFn, Toolkit } from "@lucidcms/core/types";
import { RECORDS_URL, SETTINGS_COLLECTION_KEY } from "../constants.js";
import { cookiePolicySchema } from "../schema/settings.js";
import type { CookieSettings, CookieSettingsInput } from "../types.js";
import getDefaultLocale from "./get-default-locale.js";
import type { ResolvedCookieOptions } from "./parse-plugin-options.js";
import { signPolicy } from "./policy-token.js";

/**
 * Reads the settings document as the banner shows it, from the version asked for or else the one
 * websites are given. Null until editors save the settings.
 */
const getSettings: ServiceFn<
	[
		{
			options: ResolvedCookieOptions;
			input: CookieSettingsInput;
			/** Refuse versions websites aren't given, as the public route does. */
			publicOnly: boolean;
			documents: Toolkit["documents"];
		},
	],
	CookieSettings | null
> = async (context, { options, input, publicOnly, documents }) => {
	const environment = input.version ?? options.environments.at(-1);
	//* so a public read can't reach unpublished settings in latest
	if (
		environment === undefined ||
		(publicOnly && !options.environments.includes(environment))
	) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:plugin.cookies.version.unknown"),
			},
			data: undefined,
		};
	}

	const fallbackLocale = getDefaultLocale(context);
	const document = await documents.getSingle({
		collectionKey: SETTINGS_COLLECTION_KEY,
		version: environment,
		locale: input.locale ?? fallbackLocale,
		fallbackLocale,
		depth: 0,
	});
	if (document.error?.status === 404) return { error: undefined, data: null };
	if (document.error) return document;
	if (document.data === null) return { error: undefined, data: null };

	const policy = cookiePolicySchema.safeParse({
		...document.data.fields,
		locale: document.data.locale ?? null,
		environment,
	});
	if (!policy.success) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:plugin.cookies.settings.invalid"),
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: {
			policy: policy.data,
			recording:
				options.recording === false || !options.recording.enabled
					? null
					: {
							endpoint: new URL(RECORDS_URL, context.config.url).href,
							token: signPolicy(context, policy.data),
						},
		},
	};
};

export default getSettings;
