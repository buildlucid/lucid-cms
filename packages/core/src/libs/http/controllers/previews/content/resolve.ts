import { createFactory } from "hono/factory";
import constants from "../../../../../constants/constants.js";
import type { PreviewResolution } from "../../../../../exports/types.js";
import { controllerSchemas } from "../../../../../schemas/previews.js";
import { previewSessionServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import externalAuthentication from "../../../middleware/external-authenticate.js";
import rateLimiter from "../../../middleware/rate-limiter.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const resolvePreviewController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Validate a preview token for use by a browser application.",
		tags: ["content-previews"],
		summary: "Resolve Preview",
		responses: openApi.responses({
			dataSchema: controllerSchemas.resolve.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.resolve.body),
		security: openApi.security({ optional: true }),
	})),
	externalAuthentication({ optional: true }),
	rateLimiter({
		mode: "ip",
		scope: "preview-resolve",
		limit: constants.rateLimit.scopes.standard.limit,
		windowMs: 60_000,
		skip: (c) => Boolean(c.get("externalAuth")),
	}),
	validate("json", controllerSchemas.resolve.body),
	async (c) => {
		const { token } = c.req.valid("json");
		const context = createServiceContext(c);

		const preview = await serviceWrapper(previewSessionServices.resolve, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.preview.resolve.error.name"),
				message: copy("server:core.routes.preview.resolve.error.message"),
			},
		})(context, { token });
		if (preview.error) throw new LucidError(preview.error);

		c.header("Cache-Control", "private, no-store");
		c.header("Pragma", "no-cache");
		c.header("Referrer-Policy", "no-referrer");

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: {
					mode: preview.data.mode,
					expiresAt: preview.data.expiresAt,
					entry: preview.data.entry,
				} satisfies PreviewResolution,
			}),
		);
	},
);

export default resolvePreviewController;
