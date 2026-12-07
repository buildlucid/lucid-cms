import constants from "../../constants/constants.js";
import { normalizeCopy } from "../i18n/copy.js";
import type { StandardSchemaV1 } from "../standard-schema/types.js";
import type {
	DefineNotificationOptions,
	NotificationDataSchema,
	NotificationDefinition,
	NotificationEmailTemplateName,
} from "./types.js";

/**
 * Defines a notification type. Add it to `config.notifications`,
 * then send it with `toolkit.notifications.send`. Sends of unregistered types
 * are refused. People manage it in the notification settings and their own
 * email preferences. Emails wait `email.delayMinutes` and are skipped for
 * anyone who reads the notification first. A project template at
 * `emails/notifications/<area>/<event>.kiln` replaces its email.
 *
 * @example
 * const orderFailed = defineNotification({
 * 	key: "shop:order-failed",
 * 	category: { key: "shop", label: "Shop" },
 * 	label: "Order failed",
 * 	description: "An order could not be processed.",
 * 	level: "error",
 * 	actionRequired: true,
 * 	audience: { permission: "shop:orders:manage" },
 * 	email: { delayMinutes: 0 },
 * 	data: z.object({ orderId: z.number(), reason: z.string() }),
 * 	render: ({ data }) => ({
 * 		title: `Order #${data.orderId} failed`,
 * 		body: data.reason,
 * 		href: `/admin/shop/orders/${data.orderId}`,
 * 	}),
 * });
 */
const defineNotification = <
	const Key extends string,
	Data extends NotificationDataSchema,
	const Template extends NotificationEmailTemplateName<
		StandardSchemaV1.InferOutput<Data>
	> = never,
>(
	options: DefineNotificationOptions<Key, Data, Template>,
): NotificationDefinition<Key, Data> => ({
	type: "notification-definition",
	key: options.key,
	category: {
		key: options.category.key,
		label: normalizeCopy(options.category.label),
	},
	label: normalizeCopy(options.label),
	description: normalizeCopy(options.description),
	level: options.level ?? "info",
	actionRequired: options.actionRequired ?? false,
	mandatory: options.mandatory ?? false,
	audience: options.audience,
	receivable: options.receivable,
	data: options.data,
	defaults: {
		enabled: options.defaults?.enabled ?? true,
		email: options.defaults?.email ?? true,
	},
	render: options.render,
	email: {
		...options.email,
		delayMinutes:
			options.email?.delayMinutes ?? constants.notifications.emailDelayMinutes,
	},
});

export default defineNotification;
