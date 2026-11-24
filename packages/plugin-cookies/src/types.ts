import type { z } from "@lucidcms/core";
import type {
	CollectionGroupOptions,
	CollectionPublishingOptions,
} from "@lucidcms/core/types";
import type {
	cookiePolicySchema,
	settingsInputSchema,
} from "./schema/settings.js";

export type CookiePolicy = z.output<typeof cookiePolicySchema>;
export type CookieSettingsInput = z.input<typeof settingsInputSchema>;

export type CookieSettings = {
	policy: CookiePolicy;
	/** Where and how the browser records a decision. Null when recording is off. */
	recording: { endpoint: string; token: string } | null;
};

export type CookiePluginOptions = {
	group?: CollectionGroupOptions;
	publishing?: CollectionPublishingOptions;
	/** Off unless set. `true` keeps decisions for 180 days and limits each IP to 30 a minute. */
	recording?:
		| boolean
		| {
				retentionDays?: number;
				/** Set to false when a proxy already limits this route. */
				rateLimit?: false | { limit: number; windowMs: number };
		  };
};
