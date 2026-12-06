import { copy, defineRoute, LucidError } from "@lucidcms/core";
import { ADAPTER_KEY, WEBHOOK_PATH } from "../constants.js";
import { webhookEventSchema } from "../schema/webhook.js";
import type { PluginOptions } from "../types.js";
import verifyWebhook from "../utils/verify-webhook.js";

/**
 * Refreshes video status from Bunny's API. A 500 response lets Bunny retry a failed refresh.
 */
const webhookRoute = (
	options: Pick<PluginOptions, "libraryId"> & { readOnlyApiKey: string },
) =>
	defineRoute({
		method: "post",
		path: WEBHOOK_PATH,
		docs: {
			description:
				"Receives Bunny Stream webhooks and refreshes the video's media once its status changes.",
			tags: ["bunny-stream-plugin"],
			summary: "Bunny Stream Webhook",
		},
		handler: async ({ hono, toolkit }) => {
			const body = new Uint8Array(await hono.req.arrayBuffer());
			if (
				!verifyWebhook({
					body,
					signature: hono.req.header("x-bunnystream-signature"),
					version: hono.req.header("x-bunnystream-signature-version"),
					algorithm: hono.req.header("x-bunnystream-signature-algorithm"),
					readOnlyApiKey: options.readOnlyApiKey,
				})
			) {
				throw new LucidError({
					status: 401,
					message: copy("server:plugin.bunny.stream.webhook.invalid"),
				});
			}

			const event = webhookEventSchema.safeParse(
				JSON.parse(new TextDecoder().decode(body)),
			);
			if (
				!event.success ||
				String(event.data.VideoLibraryId) !== options.libraryId
			) {
				hono.status(204);
				return hono.body(null);
			}

			const refreshed = await toolkit.media.refreshFile({
				adapterKey: ADAPTER_KEY,
				key: event.data.VideoGuid,
				actor: { type: "system" },
			});
			if (refreshed.error) throw new LucidError(refreshed.error);

			hono.status(204);
			return hono.body(null);
		},
	});

export default webhookRoute;
