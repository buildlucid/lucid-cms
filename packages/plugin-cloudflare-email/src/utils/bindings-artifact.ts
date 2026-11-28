import type { CloudflareBindingsArtifact } from "@lucidcms/cloudflare/types";
import { EVENTS_CONSUMER } from "../constants.js";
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
			...(options.events && {
				consumers: {
					[EVENTS_CONSUMER]: {
						...(options.events !== true &&
							options.events.queueName && {
								queueName: options.events.queueName,
							}),
					},
				},
			}),
		},
	},
});
