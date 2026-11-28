import { copy } from "@lucidcms/core";
import {
	EMAIL_PRIORITY_HEADERS,
	parseEmailAddressList,
} from "@lucidcms/core/extension";
import type { EmailAdapterInstance } from "@lucidcms/core/types";
import { ADAPTER_KEY, DEFAULT_EMAIL_BINDING } from "./constants.js";
import type { PluginOptions } from "./types.js";
import fetchAttachments from "./utils/fetch-attachments.js";
import normalizeMessageId from "./utils/normalize-message-id.js";
import { resolveBinding } from "./utils/resolve-binding.js";

/** Sends email through a Cloudflare Send Email binding. */
const cloudflareEmailAdapter = (
	options: PluginOptions,
): EmailAdapterInstance => ({
	type: "email-adapter",
	key: ADAPTER_KEY,
	send: async (context, email) => {
		if (context.config.email.simulate) {
			return {
				success: true,
				deliveryStatus: "sent",
				message: copy("server:plugin.cloudflare.email.send.success"),
				data: null,
			};
		}

		const bindingName = options.binding ?? DEFAULT_EMAIL_BINDING;
		const binding = resolveBinding(context, bindingName);
		if (!binding) {
			return {
				success: false,
				deliveryStatus: "failed",
				message: copy("server:plugin.cloudflare.email.binding.missing", {
					data: { binding: bindingName },
				}),
			};
		}

		//* The binding accepts a single reply-to address.
		const replyTo = email.replyTo ? parseEmailAddressList(email.replyTo) : [];
		if (replyTo.length > 1) {
			return {
				success: false,
				deliveryStatus: "failed",
				message: copy("server:plugin.cloudflare.email.reply.to.multiple"),
			};
		}

		const attachmentsRes = await fetchAttachments(email.attachments);
		if (attachmentsRes.error) {
			return {
				success: false,
				deliveryStatus: "failed",
				message:
					attachmentsRes.error.message ??
					copy("server:plugin.cloudflare.email.send.failed"),
			};
		}

		try {
			const result = await binding.send({
				from: email.from,
				to: parseEmailAddressList(email.to),
				subject: email.subject,
				html: email.html,
				...(email.text && { text: email.text }),
				...(email.cc && { cc: parseEmailAddressList(email.cc) }),
				...(email.bcc && { bcc: parseEmailAddressList(email.bcc) }),
				...(replyTo[0] && { replyTo: replyTo[0] }),
				headers: {
					...EMAIL_PRIORITY_HEADERS[email.priority],
					...email.headers,
				},
				...(attachmentsRes.data.length > 0 && {
					attachments: attachmentsRes.data,
				}),
			});

			return {
				success: true,
				deliveryStatus: "sent",
				message: copy("server:plugin.cloudflare.email.send.success"),
				externalMessageId: normalizeMessageId(result.messageId),
				data: null,
			};
		} catch (error) {
			if (
				error instanceof Error &&
				"code" in error &&
				error.code === "E_DAILY_LIMIT_EXCEEDED"
			) {
				return {
					success: false,
					deliveryStatus: "failed",
					message: copy("server:plugin.cloudflare.email.send.daily.limit"),
				};
			}

			return {
				success: false,
				deliveryStatus: "failed",
				message:
					error instanceof Error
						? copy.literal(error.message)
						: copy("server:plugin.cloudflare.email.send.failed"),
			};
		}
	},
});

export default cloudflareEmailAdapter;
