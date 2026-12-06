import { previewParams } from "@lucidcms/client/contract";
import { z } from "@lucidcms/core";
import type { RouteSchema } from "@lucidcms/core/types";
import { keyPattern } from "../constants.js";
import type { FormReadInput, FormSubmitInput } from "../types.js";

const keySchema = z.string().trim().regex(keyPattern);
const localeSchema = z.string().trim().min(1).optional();
const versionSchema = z.string().trim().min(1).optional();

/** Input for reading a form. */
export const formReadInputSchema = z.object({
	key: keySchema,
	locale: localeSchema,
	version: versionSchema,
}) satisfies z.ZodType<FormReadInput>;

/** Input for sending a form. */
export const formSubmitInputSchema = z.object({
	key: keySchema,
	values: z.record(z.string(), z.unknown()),
	files: z.record(z.string(), z.array(z.instanceof(File))).optional(),
	captchaToken: z.string().nullable().optional(),
	locale: localeSchema,
	version: versionSchema,
}) satisfies z.ZodType<FormSubmitInput>;

const params = z.object({ key: keySchema });
const query = z.object({ locale: localeSchema, version: versionSchema });

export const controllerSchemas = {
	getSingle: {
		body: undefined,
		params,
		query,
		response: undefined,
	} satisfies RouteSchema,
	//* the body is JSON or a posted form, so the route reads it itself
	submit: {
		body: undefined,
		params,
		//* forms server code read from a version websites aren't given post with a token
		query: query.extend({ token: z.string().optional() }),
		response: undefined,
	} satisfies RouteSchema,
	preview: {
		body: undefined,
		params: undefined,
		query: z.object({
			[previewParams.token]: z.string().meta({
				description: "The preview token the builder holds",
			}),
			[previewParams.theme]: z.enum(["light", "dark"]).optional().meta({
				description: "The admin's color theme, which the page follows",
			}),
			locale: localeSchema.meta({
				description:
					"The locale to show the form in. Defaults to the default locale",
			}),
		}),
		response: undefined,
	} satisfies RouteSchema,
	pluginEmails: {
		body: undefined,
		params: undefined,
		query: undefined,
		response: z.object({ recipients: z.array(z.string()) }),
	} satisfies RouteSchema,
	exportSubmissions: {
		body: undefined,
		params: undefined,
		query: z.object({ form: keySchema }),
		response: z.object({ fileName: z.string(), csv: z.string() }),
	} satisfies RouteSchema,
	fileDownload: {
		body: undefined,
		params: z.object({
			id: z.coerce.number().int().positive(),
			mediaId: z.coerce.number().int().positive(),
		}),
		query: undefined,
		response: z.object({ url: z.string() }),
	} satisfies RouteSchema,
};
