import { copy, definePlugin } from "@lucidcms/core";
import { EMAIL_PRIORITY_HEADERS } from "@lucidcms/core/extension";
import type { EmailAdapterInstance, LucidPlugin } from "@lucidcms/core/types";
import {
	ADAPTER_KEY,
	PACKAGE_INFO,
	PLUGIN_KEY,
	WEBHOOK_ENABLED,
} from "./constants.js";
import routes from "./routes/index.js";
import type { PluginOptions } from "./types/types.js";
import isValidData from "./utils/is-valid-data.js";

type ResendEmailResponse = {
	id: string;
};

/** Sends email through Resend, with optional delivery-status webhooks. Configure email.from in Lucid config. */
const plugin: LucidPlugin<PluginOptions> = (pluginOptions) => {
	const webhookEnabled = pluginOptions.webhook?.enabled ?? WEBHOOK_ENABLED;

	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		sources: { translations: ["@lucidcms/resend/translations"] },
		defaults: () => {
			return {
				email: {
					adapter: {
						type: "email-adapter",
						key: ADAPTER_KEY,
						send: async (context, email) => {
							try {
								if (context.config.email.simulate) {
									return {
										success: true,
										deliveryStatus: "sent",
										message: copy("server:plugin.resend.email.send.success"),
										data: null,
									};
								}

								const emailPayload = {
									from: `${email.from.name} <${email.from.email}>`,
									//* Resend documents display names only for `from`, so recipients go as bare addresses
									to: email.to.map((recipient) => recipient.email),
									subject: email.subject,
									html: email.html,
									...(email.cc && {
										cc: email.cc.map((recipient) => recipient.email),
									}),
									...(email.bcc && {
										bcc: email.bcc.map((recipient) => recipient.email),
									}),
									...(email.replyTo && {
										reply_to: email.replyTo.map((address) => address.email),
									}),
									...(email.text && { text: email.text }),
									headers: {
										...EMAIL_PRIORITY_HEADERS[email.priority],
										...(email.headers || {}),
									},
									attachments: email.attachments?.map((attachment) => ({
										path: attachment.url,
										filename: attachment.filename,
										...(attachment.contentType && {
											content_type: attachment.contentType,
										}),
										...(attachment.disposition === "inline" && {
											content_id: attachment.contentId,
										}),
									})),
								};

								const response = await fetch("https://api.resend.com/emails", {
									method: "POST",
									headers: {
										Authorization: `Bearer ${pluginOptions.apiKey}`,
										"Content-Type": "application/json",
									},
									body: JSON.stringify(emailPayload),
								});

								const data = (await response.json()) as ResendEmailResponse;

								if (!response.ok) {
									return {
										success: false,
										deliveryStatus: "failed",
										message: copy("server:plugin.resend.email.send.failed"),
									};
								}

								return {
									success: true,
									deliveryStatus: webhookEnabled ? "sent" : "delivered",
									message: copy("server:plugin.resend.email.send.success"),
									data: isValidData(data) ? data : null,
									externalMessageId: data.id,
								};
							} catch (error) {
								return {
									success: false,
									deliveryStatus: "failed",
									message:
										error instanceof Error
											? copy.literal(error.message)
											: copy("server:plugin.resend.email.send.failed"),
								};
							}
						},
					} satisfies EmailAdapterInstance,
				},
			};
		},
		configure: (draft) => {
			if (pluginOptions.webhook?.enabled) {
				draft.http.routes.push(...routes(pluginOptions));
			}
		},
	});
};

export default plugin;
