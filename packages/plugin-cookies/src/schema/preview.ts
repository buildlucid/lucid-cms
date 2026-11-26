import { previewParams } from "@lucidcms/client/contract";
import { z } from "@lucidcms/core";
import type { RouteSchema } from "@lucidcms/core/types";

/** The preview page's input: the builder's preview token, its theme and the locale to show. */
export const previewSchema = {
	body: undefined,
	params: undefined,
	query: z.object({
		[previewParams.token]: z.string().meta({
			description: "The preview token the builder holds",
		}),
		[previewParams.theme]: z.enum(["light", "dark"]).optional().meta({
			description: "The admin's colour theme, which the page follows",
		}),
		locale: z.string().trim().min(1).optional().meta({
			description:
				"The locale to show the banner in. Defaults to the default locale",
		}),
	}),
	response: undefined,
} satisfies RouteSchema;
