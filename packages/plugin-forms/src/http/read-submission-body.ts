import { copy, LucidError } from "@lucidcms/core";
import type { LucidHonoContext } from "@lucidcms/core/types";
import { bodyLimit } from "hono/body-limit";
import { spam, uploads } from "../constants.js";
import isRecord from "../shared/is-record.js";

/** What a posted form holds, whichever way it was sent. */
type SubmissionBody = {
	values: Record<string, unknown>;
	files: Record<string, File[]>;
	captchaToken: string | null;
	/** The page the form says it was posted from, for browsers that post it themselves. */
	returnUrl: string | null;
};

/** Enforces the size limit from Content-Length or bytes read. */
const limitBody = async (hono: LucidHonoContext, maxSize: number) => {
	const tooLarge = new LucidError({
		type: "basic",
		status: 413,
		message: copy("server:plugin.forms.submit.too.large"),
	});
	const length = hono.req.header("content-length");

	//* checked before Hono's limit, which opens the body: a Node server then can't skip the unread
	//* rest, and resets the connection
	if (
		length !== undefined &&
		hono.req.header("transfer-encoding") === undefined &&
		Number(length) > maxSize
	) {
		throw tooLarge;
	}

	await bodyLimit({
		maxSize,
		onError: () => {
			throw tooLarge;
		},
	})(hono, async () => {});
};

/**
 * Parses answers, files and reserved fields. The captcha header takes precedence. Only multipart
 * bodies get a file allowance. Rejects unsupported, malformed or oversized input.
 */
const readSubmissionBody = async (
	hono: LucidHonoContext,
	props: {
		/** Room for the form's files, only asked for when the body is multipart. */
		fileBytes: () => Promise<number>;
	},
): Promise<SubmissionBody> => {
	const values: Record<string, unknown> = {};
	const files: Record<string, File[]> = {};
	//* the media type alone, as parameters such as a boundary can hold any text
	const mediaType = (hono.req.header("content-type") ?? "")
		.split(";", 1)[0]
		?.trim()
		.toLowerCase();
	const multipart = mediaType === "multipart/form-data";
	const json = mediaType === "application/json";

	if (
		!json &&
		!multipart &&
		mediaType !== "application/x-www-form-urlencoded"
	) {
		throw new LucidError({
			type: "basic",
			status: 415,
			message: copy("server:plugin.forms.submit.unreadable"),
		});
	}

	await limitBody(
		hono,
		uploads.answerBytes + (multipart ? await props.fileBytes() : 0),
	);

	if (json) {
		const body: unknown = await hono.req.json().catch(() => undefined);
		if (!isRecord(body)) {
			throw new LucidError({
				type: "basic",
				status: 400,
				message: copy("server:plugin.forms.submit.unreadable"),
			});
		}
		Object.assign(values, body);
	} else {
		const body = await hono.req.parseBody({ all: true }).catch(() => {
			throw new LucidError({
				type: "basic",
				status: 400,
				message: copy("server:plugin.forms.submit.unreadable"),
			});
		});
		for (const [name, value] of Object.entries(body)) {
			const items = Array.isArray(value) ? value : [value];
			const posted = items.filter((item) => item instanceof File);
			if (posted.length > 0) {
				files[name] = posted;
				continue;
			}
			//* fields posted more than once, such as a group of checkboxes, arrive as a list
			values[name] = value;
		}
	}

	const {
		[spam.captchaField]: bodyToken,
		[spam.returnField]: returnUrl,
		...answers
	} = values;
	const token = hono.req.header(spam.captchaHeader) ?? bodyToken;

	return {
		values: answers,
		files,
		captchaToken: typeof token === "string" ? token : null,
		returnUrl: typeof returnUrl === "string" ? returnUrl : null,
	};
};

export default readSubmissionBody;
