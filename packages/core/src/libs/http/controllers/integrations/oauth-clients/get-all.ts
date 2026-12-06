import { createFactory } from "hono/factory";
import { oauthClientSchemas } from "../../../../../schemas/oauth-clients.js";
import { oauthClientServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import { Permissions } from "../../../../permission/definitions.js";
import authenticate from "../../../middleware/authenticate.js";
import permissions from "../../../middleware/permissions.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const getAllController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns the registered OAuth clients.",
		tags: ["integrations"],
		summary: "Get OAuth Clients",
		responses: openApi.responses({
			dataSchema: oauthClientSchemas.getAll.response,
		}),
	})),
	authenticate(),
	permissions([Permissions.IntegrationsRead]),
	async (c) => {
		const context = createServiceContext(c);

		const getAllRes = await serviceWrapper(oauthClientServices.getAll, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.fetch.error.name"),
				message: copy("server:core.routes.integrations.fetch.error.message"),
			},
		})(context);
		if (getAllRes.error) throw new LucidError(getAllRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: getAllRes.data }));
	},
);

export default getAllController;
