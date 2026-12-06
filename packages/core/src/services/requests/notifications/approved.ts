import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import getRequestPath from "../helpers/get-request-path.js";
import { receivesRequests, requestData } from "./shared.js";

export const approvedNotification = defineNotification({
	key: "requests:approved",
	category: notificationCategories.requests,
	label: copy("admin:core.notifications.requests.approved.label", {
		defaultMessage: "Approval given",
	}),
	description: copy("admin:core.notifications.requests.approved.description", {
		defaultMessage: "A reviewer approves your request.",
	}),
	level: "success",
	audience: "recipients",
	receivable: receivesRequests,
	defaults: { email: false },
	data: requestData,
	render: ({ data }) => ({
		title: copy("server:core.notifications.requests.approved.title", {
			data: { title: data.title },
			defaultMessage: "{{title}} was approved",
		}),
		href: getRequestPath(data.requestId),
	}),
});
