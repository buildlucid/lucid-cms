import { createFactory } from "hono/factory";
import constants from "../../../../../constants/constants.js";
import { controllerSchemas } from "../../../../../schemas/account.js";
import { authServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import authenticate from "../../../middleware/authenticate.js";
import rateLimiter from "../../../middleware/rate-limiter.js";
import recentAuthentication from "../../../middleware/recent-authentication.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const createPasskeyOptionsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Creates the options for adding a passkey to the authenticated user's account, with a challenge that works once for a few minutes. Pass them to the browser, then send its response to the add passkey endpoint.",
		tags: ["account"],
		summary: "Passkey Setup Options",
		responses: openApi.responses({
			dataSchema: controllerSchemas.createPasskeyOptions.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	recentAuthentication(),
	rateLimiter({
		mode: "user",
		limit: constants.rateLimit.scopes.low.limit,
		scope: constants.rateLimit.scopes.low.scopeKey,
		windowMs: 60_000,
	}),
	async (c) => {
		const auth = c.get("auth");
		const context = createServiceContext(c);

		const optionsRes = await serviceWrapper(
			authServices.passkeys.createRegistrationOptions,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.passkeys.error.name"),
					message: copy("server:core.routes.passkeys.error.message"),
				},
			},
		)(context, {
			userId: auth.id,
		});
		if (optionsRes.error) throw new LucidError(optionsRes.error);

		c.header("Cache-Control", "private, no-store");
		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: optionsRes.data,
			}),
		);
	},
);

export default createPasskeyOptionsController;
