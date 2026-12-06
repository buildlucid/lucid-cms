import z from "zod";
import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import { Permissions } from "../../../libs/permission/definitions.js";

/**
 * Informational notification after a job's final failure. Resolves when that job next completes.
 */
export const jobFailedNotification = defineNotification({
	key: "system:job-failed",
	category: notificationCategories.system,
	label: copy("admin:core.notifications.system.job-failed.label", {
		defaultMessage: "Job failed",
	}),
	description: copy("admin:core.notifications.system.job-failed.description", {
		defaultMessage: "A background job fails after its final attempt.",
	}),
	level: "error",
	actionRequired: false,
	audience: { permission: Permissions.JobsRead },
	data: z.object({
		jobId: z.string(),
		jobKey: z.string(),
		errorMessage: z.string(),
	}),
	render: ({ data }) => ({
		title: copy("server:core.notifications.system.job-failed.title", {
			data: { key: data.jobKey },
			defaultMessage: "{{key}} failed",
		}),
		body: copy.literal(data.errorMessage),
		href: `/admin/system/jobs?${new URLSearchParams({ "filter[jobId]": data.jobId })}`,
	}),
});
