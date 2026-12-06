import { createFactory } from "hono/factory";
import constants from "../../../../../constants/constants.js";
import { controllerSchemas } from "../../../../../schemas/auth.js";
import { authServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import rateLimiter from "../../../middleware/rate-limiter.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const validateInvitationController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Validate an invitation token and retrieve user information if valid.",
		tags: ["auth"],
		summary: "Validate Invitation Token",
		responses: openApi.responses({
			dataSchema: controllerSchemas.validateInvitation.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.validateInvitation.params,
		}),
	})),
	rateLimiter({
		mode: "ip",
		limit: constants.rateLimit.scopes.standard.limit,
		scope: constants.rateLimit.scopes.standard.scopeKey,
		windowMs: 60_000,
	}),
	validate("param", controllerSchemas.validateInvitation.params),
	async (c) => {
		const { token } = c.req.valid("param");
		const context = createServiceContext(c);

		const validateRes = await serviceWrapper(
			authServices.invitation.validateInvitation,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.errors.default.name"),
					message: copy("server:core.errors.default.message"),
				},
			},
		)(context, {
			token,
		});
		if (validateRes.error) throw new LucidError(validateRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: validateRes.data,
			}),
		);
	},
);

export default validateInvitationController;
