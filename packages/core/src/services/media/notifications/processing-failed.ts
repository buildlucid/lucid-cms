import z from "zod";
import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";

/** A storage adapter couldn't finish processing a file, such as a video that failed to encode. Sent to whoever stored the file. */
export const processingFailedNotification = defineNotification({
	key: "system:media-processing-failed",
	category: notificationCategories.system,
	label: copy("admin:core.notifications.system.media-processing-failed.label", {
		defaultMessage: "Media processing failed",
	}),
	description: copy(
		"admin:core.notifications.system.media-processing-failed.description",
		{
			defaultMessage: "A file you uploaded couldn't be processed.",
		},
	),
	level: "error",
	actionRequired: false,
	audience: "recipients",
	data: z.object({
		mediaId: z.number(),
		fileName: z.string().nullable(),
	}),
	render: ({ data }) => ({
		title: copy(
			"server:core.notifications.system.media-processing-failed.title",
			{
				defaultMessage: "A media file couldn't be processed",
			},
		),
		body: data.fileName
			? copy("server:core.notifications.system.media-processing-failed.body", {
					data: { name: data.fileName },
					defaultMessage:
						"{{name}} couldn't be processed by its storage provider. Replace the file to try again.",
				})
			: copy(
					"server:core.notifications.system.media-processing-failed.body.unnamed",
					{
						defaultMessage:
							"The file couldn't be processed by its storage provider. Replace it to try again.",
					},
				),
		href: "/admin/media",
	}),
});
