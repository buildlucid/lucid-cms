import { copy, LucidError } from "@lucidcms/core";
import type {
	CollectionGroupOptions,
	CollectionLocalizationConfig,
	CollectionPublishingOptions,
} from "@lucidcms/core/types";
import z from "zod";
import { DEFAULT_RETENTION_DAYS, PLUGIN_KEY } from "../constants.js";
import type { CookiesPluginOptions } from "../types.js";

const recordingSchema = z.strictObject({
	enabled: z.boolean().default(true),
	retentionDays: z
		.number()
		.int()
		.min(1)
		.max(3650)
		.default(DEFAULT_RETENTION_DAYS),
	rateLimit: z
		.union([
			z.literal(false),
			z.strictObject({
				limit: z.number().int().positive(),
				windowMs: z.number().int().positive(),
			}),
		])
		.default({ limit: 30, windowMs: 60_000 }),
});

const optionsSchema = z.strictObject({
	localized: z.custom<CollectionLocalizationConfig>().optional(),
	publishing: z.custom<CollectionPublishingOptions>().optional(),
	group: z.custom<CollectionGroupOptions>().optional(),
	recording: z.union([z.boolean(), recordingSchema]).default(false),
});

export type RecordingOptions = z.output<typeof recordingSchema>;

/** The navigation group the settings sit in unless `group` gives another. */
const defaultGroup: CollectionGroupOptions = {
	key: "privacy",
	label: copy("admin:plugin.cookies.group.label"),
};

export type ResolvedCookieOptions = {
	localized: CollectionLocalizationConfig;
	publishing: CollectionPublishingOptions | undefined;
	group: CollectionGroupOptions;
	recording: false | RecordingOptions;
	/** Versions websites are given the settings from. The last one is the default. */
	environments: string[];
};

/** Checks the options when the plugin is created and fills in the recording defaults. */
const parsePluginOptions = (
	given: CookiesPluginOptions = {},
): ResolvedCookieOptions => {
	const parsed = optionsSchema.safeParse(given);
	if (!parsed.success) {
		throw new LucidError({
			scope: PLUGIN_KEY,
			message: `Invalid cookies plugin options:\n${z.prettifyError(parsed.error)}`,
		});
	}

	const { localized, publishing, group, recording } = parsed.data;
	const environments = publishing?.environments?.map(({ key }) => key) ?? [];

	return {
		localized: localized ?? false,
		publishing,
		group: group ?? defaultGroup,
		recording: recording === true ? recordingSchema.parse({}) : recording,
		environments: environments.length > 0 ? environments : ["latest"],
	};
};

export default parsePluginOptions;
