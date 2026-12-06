import { copy, definePlugin } from "@lucidcms/core";
import { EMAIL_PRIORITY_HEADERS } from "@lucidcms/core/extension";
import type { EmailAdapterInstance, LucidPlugin } from "@lucidcms/core/types";
import { ADAPTER_KEY, PACKAGE_INFO, PLUGIN_KEY } from "./constants.js";
import type { PluginOptions } from "./types/types.js";
import getRejectedRecipients from "./utils/get-rejected-recipients.js";
import isValidData from "./utils/is-valid-data.js";
import { resolveNodemailerAttachments } from "./utils/remote-attachments.js";
import toNodemailerAddress from "./utils/to-nodemailer-address.js";
import verifyTransporter from "./utils/verify-transporter.js";

/** Sends email through your Nodemailer transporter. Configure email.from in Lucid config. */
const plugin: LucidPlugin<PluginOptions> = (pluginOptions) => {
	return definePlugin({
		key: PLUGIN_KEY,
		package: PACKAGE_INFO,
		sources: { translations: ["@lucidcms/nodemailer/translations"] },
		defaults: () => {
			let verification: Promise<void> | undefined;
			const verifyOnce = () => {
				verification ??= verifyTransporter(pluginOptions.transporter);
				return verification;
			};
			return {
				email: {
					adapter: {
						type: "email-adapter",
						key: ADAPTER_KEY,
						lifecycle: {
							init: async (context) => {
								if (context.config.email.simulate) return;
								// SMTP verification only warns, so it can run after startup.
								void verifyOnce();
							},
							destroy: async () => {
								pluginOptions.transporter.close();
								verification = undefined;
							},
						},
						send: async (context, email) => {
							try {
								if (context.config.email.simulate) {
									return {
										success: true,
										deliveryStatus: "sent",
										message: copy(
											"server:plugin.nodemailer.email.send.success",
										),
										data: null,
									};
								}
								const attachmentsRes = await resolveNodemailerAttachments(
									email.attachments,
									pluginOptions.remoteAttachments,
								);
								if (attachmentsRes.error) {
									return {
										success: false,
										deliveryStatus: "failed",
										message:
											attachmentsRes.error.message ??
											copy("server:plugin.nodemailer.email.send.failed"),
									};
								}

								const data = await pluginOptions.transporter.sendMail({
									from: `${email.from.name} <${email.from.email}>`,
									to: email.to.map(toNodemailerAddress),
									subject: email.subject,
									cc: email.cc?.map(toNodemailerAddress),
									bcc: email.bcc?.map(toNodemailerAddress),
									replyTo: email.replyTo?.map(toNodemailerAddress),
									priority: email.priority,
									headers: {
										...EMAIL_PRIORITY_HEADERS[email.priority],
										...(email.headers || {}),
									},
									attachments: attachmentsRes.data,
									text: email.text,
									html: email.html,
								});
								return {
									success: true,
									deliveryStatus: "sent",
									message: copy("server:plugin.nodemailer.email.send.success"),
									data: isValidData(data) ? data : null,
									rejectedRecipients: getRejectedRecipients(data),
								};
							} catch (error) {
								return {
									success: false,
									deliveryStatus: "failed",
									message:
										error instanceof Error
											? copy.literal(error.message)
											: copy("server:plugin.nodemailer.email.send.failed"),
								};
							}
						},
					} satisfies EmailAdapterInstance,
				},
			};
		},
	});
};

export default plugin;
