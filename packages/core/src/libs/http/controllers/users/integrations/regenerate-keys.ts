import { createFactory } from "hono/factory";
import constants from "../../../../../constants/constants.js";
import {
	controllerSchemas,
	userIntegrationItemParamsSchema,
} from "../../../../../schemas/integrations.js";
import { integrationServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import authenticate from "../../../middleware/authenticate.js";
import rateLimiter from "../../../middleware/rate-limiter.js";
import recentAuthentication from "../../../middleware/recent-authentication.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const regenerateKeysController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Regenerates the API key for an integration owned by the selected user.",
		tags: ["integrations"],
		summary: "Regenerate User Integration Key",
		responses: openApi.responses({
			dataSchema: controllerSchemas.regenerateKeys.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: userIntegrationItemParamsSchema,
		}),
	})),
	validateCsrf(),
	authenticate(),
	recentAuthentication(),
	rateLimiter({
		mode: "user",
		limit: constants.rateLimit.scopes.sensitive.limit,
		scope: constants.rateLimit.scopes.sensitive.scopeKey,
		windowMs: 60_000,
	}),
	validate("param", userIntegrationItemParamsSchema),
	async (c) => {
		const { id, userId } = c.req.valid("param");
		const auth = c.get("auth");
		//* a new key acts as its owner, so only super admins can get one for someone else
		if (userId !== auth.id && !auth.superAdmin) {
			throw new LucidError({ type: "authorization", status: 403 });
		}
		const context = createServiceContext(c);

		const regenerateKeysRes = await serviceWrapper(
			integrationServices.regenerateKeys,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.integrations.update.error.name"),
					message: copy("server:core.routes.integrations.update.error.message"),
				},
			},
		)(context, {
			id,
			userId,
		});
		if (regenerateKeysRes.error) throw new LucidError(regenerateKeysRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: regenerateKeysRes.data,
			}),
		);
	},
);

export default regenerateKeysController;
