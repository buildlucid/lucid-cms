import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import { chatHref, receivesAgent, routineData } from "./shared.js";

export const routineFailedNotification = defineNotification({
	key: "agents:routine-failed",
	category: notificationCategories.agents,
	label: copy("admin:core.notifications.agents.routine-failed.label", {
		defaultMessage: "Routine failed",
	}),
	description: copy(
		"admin:core.notifications.agents.routine-failed.description",
		{ defaultMessage: "A routine you look after stops with an error." },
	),
	level: "error",
	actionRequired: true,
	audience: "recipients",
	receivable: receivesAgent,
	data: routineData,
	render: ({ data }) => ({
		title: copy("server:core.notifications.agents.routine-failed.title", {
			data: { label: data.label },
			defaultMessage: "{{label}} failed",
		}),
		body: copy.literal(data.excerpt),
		href: chatHref(data.conversationId),
	}),
});
