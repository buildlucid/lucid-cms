import z from "zod";
import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import getRequestPath from "../helpers/get-request-path.js";
import { receivesRequests, requestData } from "./shared.js";

export const closedNotification = defineNotification({
	key: "requests:closed",
	category: notificationCategories.requests,
	label: copy("admin:core.notifications.requests.closed.label", {
		defaultMessage: "Request closed",
	}),
	description: copy("admin:core.notifications.requests.closed.description", {
		defaultMessage: "A request you are part of is closed or reopened.",
	}),
	audience: "recipients",
	receivable: receivesRequests,
	defaults: { email: false },
	data: requestData.extend({ reopened: z.boolean() }),
	render: ({ data }) => ({
		title: data.reopened
			? copy("server:core.notifications.requests.reopened.title", {
					data: { title: data.title },
					defaultMessage: "{{title}} was reopened",
				})
			: copy("server:core.notifications.requests.closed.title", {
					data: { title: data.title },
					defaultMessage: "{{title}} was closed",
				}),
		href: getRequestPath(data.requestId),
	}),
});
