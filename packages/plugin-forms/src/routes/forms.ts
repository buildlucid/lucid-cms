import {
	copy,
	defineContentApiRoute,
	formatApiResponse,
	LucidError,
	middleware,
} from "@lucidcms/core";
import type {
	LucidHonoContext,
	LucidRouteMiddleware,
} from "@lucidcms/core/types";
import { routes } from "../constants.js";
import readSubmissionBody from "../http/read-submission-body.js";
import resolveReturnUrl from "../http/resolve-return-url.js";
import { controllerSchemas } from "../schema/forms.js";
import getFormSettings from "../services/forms/get-form-settings.js";
import { isVersionToken } from "../services/forms/version-token.js";
import type { FormsPluginOptionsInternal } from "../services/parse-plugin-options.js";
import resolveFileBytes from "../services/submissions/resolve-file-bytes.js";
import { createFormsToolkit } from "../toolkit/index.js";

/** Whether the request came from a script that reads JSON, rather than a form the browser posted itself. */
const wantsJson = (hono: LucidHonoContext) =>
	[hono.req.header("content-type"), hono.req.header("accept")].some((header) =>
		header?.toLowerCase().includes("application/json"),
	);

/**
 * Public form reads and rate-limited submissions. Only public versions are available unless a
 * submission carries a token for the version read by server code.
 */
const formsRoutes = (options: FormsPluginOptionsInternal) => {
	const submitMiddleware: LucidRouteMiddleware[] = [];
	if (options.rateLimit !== false) {
		submitMiddleware.push(
			middleware.rateLimiter({
				mode: "ip",
				scope: "forms-submit",
				limit: options.rateLimit.limit,
				windowMs: options.rateLimit.windowMs,
			}),
		);
	}

	return [
		defineContentApiRoute({
			method: "get",
			path: `${routes.content}/:key`,
			schema: controllerSchemas.getSingle,
			access: { type: "public" },
			docs: {
				description:
					"Returns what a website needs to draw a form and send it: its fields, where it posts and what a captcha widget needs.",
				tags: ["forms-plugin"],
				summary: "Get Form",
			},
			handler: async ({ hono, context, input }) => {
				const form = await createFormsToolkit(context, options, true).getSingle(
					{
						key: input.params.key,
						locale: input.query.locale,
						version: input.query.version,
					},
				);
				if (form.error) throw new LucidError(form.error);
				if (form.data === null) {
					throw new LucidError({
						type: "basic",
						status: 404,
						code: "not_found",
						name: copy("server:plugin.forms.not.found.name"),
						message: copy("server:plugin.forms.not.found"),
					});
				}

				return hono.json(formatApiResponse(hono, { data: form.data }));
			},
		}),
		defineContentApiRoute({
			method: "post",
			path: `${routes.content}/:key/submit`,
			schema: controllerSchemas.submit,
			access: { type: "public" },
			middleware: submitMiddleware,
			docs: {
				description:
					"Sends a form, as JSON or as a posted form with any files. Scripts get the confirmation back, with refused answers in `errors` by field key. Browsers posting the form themselves are redirected.",
				tags: ["forms-plugin"],
				summary: "Submit Form",
			},
			handler: async ({ hono, context, toolkit, input }) => {
				const { key } = input.params;
				const { locale, version, token } = input.query;
				//* server code read the form from this version, so it may be sent to it
				const signed =
					version !== undefined &&
					token !== undefined &&
					isVersionToken(context, { key, version, token });
				const { returnUrl, ...submission } = await readSubmissionBody(hono, {
					fileBytes: async () => {
						const form = await getFormSettings(context, {
							options,
							input: { key, locale, version },
							publicOnly: !signed,
							documents: toolkit.documents,
						});

						//* a form that can't be read gets room for answers only, and sending it reports why
						return resolveFileBytes(
							form.error ? null : form.data,
							context.config.media.limits.uploadBytes,
						);
					},
				});
				const sent = await createFormsToolkit(context, options, !signed).submit(
					{
						key,
						locale,
						version,
						...submission,
					},
				);

				if (wantsJson(hono)) {
					if (sent.error) throw new LucidError(sent.error);
					return hono.json(
						formatApiResponse(hono, {
							data: { confirmation: sent.data.confirmation },
						}),
					);
				}

				const next = resolveReturnUrl(hono, {
					key,
					returnUrl,
					outcome: sent.error ? { error: true } : sent.data,
				});
				if (next === null) {
					if (sent.error) throw new LucidError(sent.error);
					return hono.json(
						formatApiResponse(hono, {
							data: { confirmation: sent.data.confirmation },
						}),
					);
				}
				return hono.redirect(next, 303);
			},
		}),
	];
};

export default formsRoutes;
