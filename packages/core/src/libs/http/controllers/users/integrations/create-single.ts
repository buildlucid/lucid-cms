import { createFactory } from "hono/factory";
import {
	controllerSchemas,
	userIntegrationParamsSchema,
} from "../../../../../schemas/integrations.js";
import { integrationServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import authenticate from "../../../middleware/authenticate.js";
import recentAuthentication from "../../../middleware/recent-authentication.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Creates an API key integration owned by the selected user.",
		tags: ["integrations"],
		summary: "Create User Integration",
		responses: openApi.responses({
			dataSchema: controllerSchemas.createSingle.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: userIntegrationParamsSchema,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	recentAuthentication(),
	validate("param", userIntegrationParamsSchema),
	validate("json", controllerSchemas.createSingle.body),
	async (c) => {
		const { name, description, enabled, expiry, scopes } = c.req.valid("json");
		const { userId } = c.req.valid("param");
		const auth = c.get("auth");
		if (userId !== auth.id && !auth.superAdmin) {
			throw new LucidError({ type: "authorization", status: 403 });
		}
		const context = createServiceContext(c);

		const integrationRes = await serviceWrapper(
			integrationServices.createSingle,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.integrations.create.error.name"),
					message: copy("server:core.routes.integrations.create.error.message"),
				},
			},
		)(context, {
			name,
			description,
			enabled,
			expiry,
			scopes,
			userId,
		});
		if (integrationRes.error) throw new LucidError(integrationRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: integrationRes.data,
			}),
		);
	},
);

export default createSingleController;
