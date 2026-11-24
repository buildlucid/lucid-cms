import { copy, LucidError, z } from "@lucidcms/core";
import type {
	CollectionGroupOptions,
	CollectionPublishingOptions,
} from "@lucidcms/core/types";
import { PLUGIN_KEY } from "../constants.js";
import type { CookiePluginOptions } from "../types.js";

const recordingSchema = z.strictObject({
	retentionDays: z.number().int().min(1).max(3650).default(180),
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
	group: z.custom<CollectionGroupOptions>().optional(),
	publishing: z.custom<CollectionPublishingOptions>().optional(),
	recording: z.union([z.boolean(), recordingSchema]).default(false),
});

export type RecordingOptions = z.output<typeof recordingSchema>;

/** The navigation group the settings sit in unless `group` gives another. */
const defaultGroup: CollectionGroupOptions = {
	key: "privacy",
	label: copy("admin:plugin.cookies.group.label"),
};

export type ResolvedCookieOptions = {
	group: CollectionGroupOptions;
	publishing: CollectionPublishingOptions | undefined;
	recording: false | RecordingOptions;
	/** Environments the settings can be read from. The last one is the default. */
	environments: string[];
};

/** Checks the options when the plugin is created and fills in the recording defaults. */
const parsePluginOptions = (
	given: CookiePluginOptions = {},
): ResolvedCookieOptions => {
	const parsed = optionsSchema.safeParse(given);
	if (!parsed.success) {
		throw new LucidError({
			scope: PLUGIN_KEY,
			message: `Invalid cookies plugin options:\n${z.prettifyError(parsed.error)}`,
		});
	}

	const { group, publishing, recording } = parsed.data;
	const environments = publishing?.environments?.map(({ key }) => key) ?? [];

	return {
		group: group ?? defaultGroup,
		publishing,
		recording: recording === true ? recordingSchema.parse({}) : recording,
		environments: environments.length > 0 ? environments : ["latest"],
	};
};

export default parsePluginOptions;
