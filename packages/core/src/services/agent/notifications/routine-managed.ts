import z from "zod";
import { copy } from "../../../libs/i18n/copy.js";
import { notificationCategories } from "../../../libs/notifications/categories.js";
import defineNotification from "../../../libs/notifications/define-notification.js";
import { receivesAgent } from "./shared.js";

/** Tells an owner that someone overseeing routines paused, resumed or deleted one of theirs. */
export const routineManagedNotification = defineNotification({
	key: "agents:routine-managed",
	category: notificationCategories.agents,
	label: copy("admin:core.notifications.agents.routine-managed.label", {
		defaultMessage: "Routine changed by an admin",
	}),
	description: copy(
		"admin:core.notifications.agents.routine-managed.description",
		{
			defaultMessage:
				"Someone who manages all routines pauses, resumes or deletes one of yours.",
		},
	),
	level: "info",
	audience: "recipients",
	receivable: receivesAgent,
	defaults: { email: false },
	data: z.object({
		label: z.string(),
		action: z.enum(["paused", "resumed", "deleted"]),
	}),
	render: ({ data }) => {
		switch (data.action) {
			case "paused":
				return {
					title: copy(
						"server:core.notifications.agents.routine-managed.paused",
						{
							data: { label: data.label },
							defaultMessage: "{{label}} was paused",
						},
					),
					href: "/admin/agent/routines",
				};
			case "resumed":
				return {
					title: copy(
						"server:core.notifications.agents.routine-managed.resumed",
						{
							data: { label: data.label },
							defaultMessage: "{{label}} was resumed",
						},
					),
					href: "/admin/agent/routines",
				};
			case "deleted":
				return {
					title: copy(
						"server:core.notifications.agents.routine-managed.deleted",
						{
							data: { label: data.label },
							defaultMessage: "{{label}} was deleted",
						},
					),
					body: copy(
						"server:core.notifications.agents.routine-managed.deleted.body",
						{ defaultMessage: "Its past chats are kept." },
					),
				};
		}
	},
});
