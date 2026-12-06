import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import getRequestPath from "../helpers/get-request-path.js";
import { receivesRequests, requestData } from "./shared.js";

export const completedNotification = defineNotification({
	key: "requests:completed",
	category: notificationCategories.requests,
	label: copy("admin:core.notifications.requests.completed.label", {
		defaultMessage: "Request completed",
	}),
	description: copy("admin:core.notifications.requests.completed.description", {
		defaultMessage: "A request you are part of has been completed.",
	}),
	level: "success",
	audience: "recipients",
	receivable: receivesRequests,
	defaults: { email: false },
	data: requestData,
	render: ({ data }) => ({
		title: copy("server:core.notifications.requests.completed.title", {
			data: { title: data.title },
			defaultMessage: "{{title}} was completed",
		}),
		href: getRequestPath(data.requestId),
	}),
});
