import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import { chatHref, receivesAgent, routineData } from "./shared.js";

export const routineReportedNotification = defineNotification({
	key: "agents:routine-reported",
	category: notificationCategories.agents,
	label: copy("admin:core.notifications.agents.routine-reported.label", {
		defaultMessage: "Routine report",
	}),
	description: copy(
		"admin:core.notifications.agents.routine-reported.description",
		{
			defaultMessage:
				"A routine you look after finishes with something to report.",
		},
	),
	level: "success",
	audience: "recipients",
	receivable: receivesAgent,
	defaults: { email: false },
	data: routineData,
	render: ({ data }) => ({
		title: copy("server:core.notifications.agents.routine-reported.title", {
			data: { label: data.label },
			defaultMessage: "{{label}} finished",
		}),
		body: copy.literal(data.excerpt),
		href: chatHref(data.conversationId),
	}),
});
