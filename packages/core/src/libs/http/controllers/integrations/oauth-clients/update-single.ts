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

const updateSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Updates a registered OAuth client.",
		tags: ["integrations"],
		summary: "Update OAuth Client",
		responses: openApi.responses({
			dataSchema: oauthClientSchemas.updateSingle.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
			params: oauthClientSchemas.updateSingle.params,
		}),
		requestBody: openApi.requestBody(oauthClientSchemas.updateSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.IntegrationsUpdate]),
	validate("param", oauthClientSchemas.updateSingle.params),
	validate("json", oauthClientSchemas.updateSingle.body),
	async (c) => {
		const { id } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const updateRes = await serviceWrapper(oauthClientServices.updateSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.update.error.name"),
				message: copy("server:core.routes.integrations.update.error.message"),
			},
		})(context, {
			id,
			...body,
			userId: c.get("auth").id,
		});
		if (updateRes.error) throw new LucidError(updateRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: updateRes.data }));
	},
);

export default updateSingleController;
