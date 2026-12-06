import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import { chatHref, receivesAgent, routineData } from "./shared.js";

export const routineReviewNeededNotification = defineNotification({
	key: "agents:routine-review-needed",
	category: notificationCategories.agents,
	label: copy("admin:core.notifications.agents.routine-review-needed.label", {
		defaultMessage: "Routine needs review",
	}),
	description: copy(
		"admin:core.notifications.agents.routine-review-needed.description",
		{
			defaultMessage:
				"A routine you look after asks for its work to be checked.",
		},
	),
	level: "warning",
	actionRequired: true,
	audience: "recipients",
	receivable: receivesAgent,
	data: routineData,
	render: ({ data }) => ({
		title: copy(
			"server:core.notifications.agents.routine-review-needed.title",
			{
				data: { label: data.label },
				defaultMessage: "{{label}} needs review",
			},
		),
		body: copy.literal(data.excerpt),
		href: chatHref(data.conversationId),
	}),
});
