import { copy } from "@lucidcms/core";
import { recordEmailDeliveryEvent } from "@lucidcms/core/extension";
import type { EmailDeliveryStatus, ServiceFn } from "@lucidcms/core/types";
import { Webhook } from "svix";
import { controllerSchemas } from "../schema/webhook.js";
import type { PluginOptions } from "../types/types.js";

const webhook: ServiceFn<
	[
		{
			rawBody: string;
			headers: Record<string, string>;
			pluginOptions: PluginOptions;
		},
	],
	boolean
> = async (context, data) => {
	if (!data.pluginOptions.webhook?.enabled) {
		return {
			error: {
				type: "basic",
				status: 500,
				message: copy("server:plugin.resend.webhooks.not.enabled"),
			},
			data: undefined,
		};
	}

	if (!data.pluginOptions.webhook?.secret) {
		return {
			error: {
				type: "basic",
				status: 500,
				message: copy("server:plugin.resend.webhooks.secret.not.configured"),
			},
			data: undefined,
		};
	}

	const wh = new Webhook(data.pluginOptions.webhook.secret);

	try {
		wh.verify(data.rawBody, data.headers);
	} catch (_error) {
		return {
			error: {
				type: "authorisation",
				status: 401,
				message: copy("server:plugin.resend.webhooks.signature.invalid"),
			},
			data: undefined,
		};
	}

	const jsonBody = JSON.parse(data.rawBody);
	const body = controllerSchemas.webhook.body.safeParse(jsonBody);

	if (!body.success) {
		return {
			error: {
				type: "validation",
				status: 400,
				message: copy("server:plugin.resend.webhooks.body.invalid"),
			},
			data: undefined,
		};
	}

	const validEventTypes = [
		"email.bounced",
		"email.clicked",
		"email.complained",
		"email.delivered",
		"email.delivery_delayed",
		"email.failed",
		"email.opened",
		"email.scheduled",
		"email.sent",
	];
	if (!validEventTypes.includes(body.data.type)) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:plugin.resend.webhooks.event.type.invalid"),
			},
			data: undefined,
		};
	}

	let newDeliveryStatus: EmailDeliveryStatus;
	switch (body.data.type) {
		case "email.bounced":
			newDeliveryStatus = "bounced";
			break;
		case "email.complained":
			newDeliveryStatus = "complained";
			break;
		case "email.delivered":
			newDeliveryStatus = "delivered";
			break;
		case "email.delivery_delayed":
			newDeliveryStatus = "delayed";
			break;
		case "email.failed":
			newDeliveryStatus = "failed";
			break;
		case "email.opened":
			newDeliveryStatus = "opened";
			break;
		case "email.scheduled":
			newDeliveryStatus = "scheduled";
			break;
		case "email.sent":
			newDeliveryStatus = "sent";
			break;
		case "email.clicked":
			newDeliveryStatus = "clicked";
			break;
		default:
			newDeliveryStatus = "sent";
			break;
	}

	const recordRes = await recordEmailDeliveryEvent(context, {
		externalMessageId: body.data.data.email_id,
		status: newDeliveryStatus,
		occurredAt: new Date(body.data.created_at),
	});
	if (recordRes.error) return recordRes;
	//* Resend retries failed webhooks, which covers events that arrive before the send stored its ID
	if (recordRes.data === "not-found") {
		return {
			error: {
				type: "basic",
				status: 404,
				message: copy("server:plugin.resend.transactions.not.found"),
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: true,
	};
};

export default webhook;
