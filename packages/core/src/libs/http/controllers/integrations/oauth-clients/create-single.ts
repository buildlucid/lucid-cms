import { createFactory } from "hono/factory";
import { oauthClientSchemas } from "../../../../../schemas/oauth-clients.js";
import { oauthClientServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import { Permissions } from "../../../../permission/definitions.js";
import authenticate from "../../../middleware/authenticate.js";
import permissions from "../../../middleware/permissions.js";
import validateCsrf from "../../../middleware/validate-csrf.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Creates a pre-registered OAuth client.",
		tags: ["integrations"],
		summary: "Create OAuth Client",
		responses: openApi.responses({
			dataSchema: oauthClientSchemas.createSingle.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(oauthClientSchemas.createSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.IntegrationsCreate]),
	validate("json", oauthClientSchemas.createSingle.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const createRes = await serviceWrapper(oauthClientServices.createSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.create.error.name"),
				message: copy("server:core.routes.integrations.create.error.message"),
			},
		})(context, {
			...body,
			userId: c.get("auth").id,
		});
		if (createRes.error) throw new LucidError(createRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: createRes.data }));
	},
);

export default createSingleController;
