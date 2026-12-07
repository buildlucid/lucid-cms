import { copy, defineNotification } from "@lucidcms/core";
import z from "zod";
import { SUBMISSIONS_READ_PERMISSION } from "../constants.js";
import submissionPath from "../shared/submission-path.js";

/**
 * Tells people who can read submissions that a form was sent. Emails follow the notification
 * settings, so they wait a few minutes and skip anyone who has read it by then.
 */
const submissionReceived = defineNotification({
	key: "forms:submission-received",
	category: {
		key: "forms",
		label: copy("admin:plugin.forms.notifications.category"),
	},
	label: copy("admin:plugin.forms.notifications.submission.label"),
	description: copy("admin:plugin.forms.notifications.submission.description"),
	audience: { permission: SUBMISSIONS_READ_PERMISSION },
	data: z.object({
		formLabel: z.string(),
		/** An answer that says who it is from. Null when the form doesn't store its submissions, so no answer is kept here either. */
		summary: z.string().nullable(),
		/** Null when the form doesn't store its submissions. */
		submissionId: z.number().nullable(),
	}),
	render: ({ data }) => ({
		title: copy("admin:plugin.forms.notifications.submission.title", {
			data: { form: data.formLabel },
		}),
		body: data.summary ?? undefined,
		href:
			data.submissionId === null
				? undefined
				: submissionPath(data.submissionId),
	}),
});

export default submissionReceived;
