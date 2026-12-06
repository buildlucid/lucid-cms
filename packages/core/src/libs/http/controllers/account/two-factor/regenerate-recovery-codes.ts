import { createFactory } from "hono/factory";
import constants from "../../../../../constants/constants.js";
import { controllerSchemas } from "../../../../../schemas/account.js";
import { accountServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import authenticate from "../../../middleware/authenticate.js";
import rateLimiter from "../../../middleware/rate-limiter.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const regenerateRecoveryCodesController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Replaces the authenticated user's recovery codes, after a code from their authenticator app or an old recovery code. The new codes are only shown once.",
		tags: ["account"],
		summary: "Regenerate Recovery Codes",
		responses: openApi.responses({
			dataSchema: controllerSchemas.regenerateRecoveryCodes.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(
			controllerSchemas.regenerateRecoveryCodes.body,
		),
	})),
	validateCsrf(),
	authenticate(),
	rateLimiter({
		mode: "user",
		limit: constants.rateLimit.scopes.twoFactor.limit,
		scope: constants.rateLimit.scopes.twoFactor.scopeKey,
		windowMs: 15 * 60_000,
	}),
	validate("json", controllerSchemas.regenerateRecoveryCodes.body),
	async (c) => {
		const proof = c.req.valid("json");
		const auth = c.get("auth");
		const context = createServiceContext(c);

		const regenerateRes = await serviceWrapper(
			accountServices.regenerateRecoveryCodes,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.two.factor.error.name"),
					message: copy("server:core.routes.two.factor.error.message"),
				},
			},
		)(context, {
			userId: auth.id,
			proof: proof,
		});
		if (regenerateRes.error) throw new LucidError(regenerateRes.error);

		c.header("Cache-Control", "private, no-store");
		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: regenerateRes.data,
			}),
		);
	},
);

export default regenerateRecoveryCodesController;
