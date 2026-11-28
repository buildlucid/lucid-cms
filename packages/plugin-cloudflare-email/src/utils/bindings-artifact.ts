import type { CloudflareBindingsArtifact } from "@lucidcms/cloudflare/types";
import type { PluginOptions } from "../types.js";

export const createBindingsArtifact = (
	options: PluginOptions,
): CloudflareBindingsArtifact => ({
	type: "cloudflare:bindings",
	custom: {
		bindings: {
			email: {
				...(options.binding && { binding: options.binding }),
				...(options.allowedSenderAddresses && {
					allowedSenderAddresses: options.allowedSenderAddresses,
				}),
			},
		},
	},
});
