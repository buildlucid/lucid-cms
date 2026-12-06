import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/integrations.js";
import { integrationServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getScopesController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns all available integration scopes grouped by key.",
		tags: ["integrations"],
		summary: "Get Integration Scopes",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getScopes.response,
		}),
	})),
	authenticate(),
	permissions([Permissions.IntegrationsRead]),
	async (c) => {
		const context = createServiceContext(c);
		const getScopesRes = await serviceWrapper(integrationServices.getScopes, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.fetch.error.name"),
				message: copy("server:core.routes.integrations.fetch.error.message"),
			},
		})(context, {});
		if (getScopesRes.error) throw new LucidError(getScopesRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: getScopesRes.data,
			}),
		);
	},
);

export default getScopesController;
