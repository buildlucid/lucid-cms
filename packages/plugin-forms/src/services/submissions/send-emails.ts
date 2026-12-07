import { logger } from "@lucidcms/core";
import { createToolkit } from "@lucidcms/core/toolkit";
import type { ServiceFn } from "@lucidcms/core/types";
import z from "zod";
import { FORM_LABEL_TOKEN, PLUGIN_KEY } from "../../constants.js";
import submissionPath from "../../shared/submission-path.js";
import type { FormSettings, SubmissionFile } from "../../types.js";
import getEmailTemplate from "./get-email-template.js";
import readFileLinks from "./read-file-links.js";
import renderTokens from "./render-tokens.js";

const address = z.email();

/**
 * Resolves recipient tokens one entry at a time, requiring one valid address per entry to prevent
 * injected recipients.
 */
const readAddresses = (line: string, tokens: Record<string, string>) =>
	line
		.split(",")
		.map((entry) => renderTokens(entry, tokens).trim())
		.filter((entry) => address.safeParse(entry).success);

/**
 * Queues submission emails with template-escaped answers, in the form's own template when the
 * project has one. Public files are linked, and emails that ask for it get a button to the stored
 * submission. Logs and skips invalid recipients without blocking other emails. Returns queued IDs.
 */
const sendEmails: ServiceFn<
	[
		{
			form: FormSettings;
			/** Answers as people read them, by field key. */
			answers: Record<string, string>;
			files: SubmissionFile[];
			/** The stored submission's document ID, or null when the form doesn't store them. */
			submissionId: number | null;
		},
	],
	number[]
> = async (context, data) => {
	const { form, answers } = data;
	if (form.emails.length === 0) return { error: undefined, data: [] };

	const toolkit = createToolkit(context);
	const links = await readFileLinks(context, { files: data.files });
	if (links.error) return links;

	const rows = form.fields.flatMap((formField) => {
		const value = answers[formField.key];
		return value === undefined || value === ""
			? []
			: [
					{
						label: formField.label,
						value,
						links: links.data[formField.key] ?? [],
					},
				];
	});
	//* a field with the key `form` keeps its own token
	const tokens = { [FORM_LABEL_TOKEN]: form.label, ...answers };
	const template = getEmailTemplate(context.config, form.key);
	const submissionLink =
		data.submissionId === null
			? null
			: new URL(submissionPath(data.submissionId), context.config.url).href;
	const ids: number[] = [];

	for (const email of form.emails) {
		const to = readAddresses(email.to, tokens);
		if (to.length === 0) {
			logger.warn({
				scope: PLUGIN_KEY,
				message: `An email of form '${form.key}' has no valid recipient, so it wasn't sent`,
			});
			continue;
		}
		const replyTo = email.replyTo
			? readAddresses(email.replyTo, tokens)[0]
			: undefined;

		const sent = await toolkit.email.send({
			to,
			subject: renderTokens(email.subject, tokens),
			template,
			replyTo,
			data: {
				title: form.label,
				paragraphs: email.message
					? renderTokens(email.message, tokens, { multiline: true })
							.split(/\r?\n/)
							.filter((line) => line.trim() !== "")
					: [],
				rows,
				//* left out otherwise, so a project's own template only has to take it once an email asks for it
				...(email.submissionLink && submissionLink !== null
					? { submissionLink }
					: {}),
			},
			//* the email's answers aren't kept in Lucid's email log unless the form keeps submissions. Its subject and recipients always are
			storage: form.store
				? undefined
				: {
						rows: { neverStore: true, previewFallback: [] },
						paragraphs: { neverStore: true, previewFallback: [] },
					},
			actor: { type: "system" },
		});
		if (sent.error) return sent;
		ids.push(sent.data.email.id);
	}

	return { error: undefined, data: ids };
};

export default sendEmails;
