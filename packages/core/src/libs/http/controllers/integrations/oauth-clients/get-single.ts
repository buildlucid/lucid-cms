import { createFactory } from "hono/factory";
import { oauthClientSchemas } from "../../../../../schemas/oauth-clients.js";
import { oauthClientServices } from "../../../../../services/index.js";
import { LucidError } from "../../../../../utils/errors/index.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import { Permissions } from "../../../../permission/definitions.js";
import authenticate from "../../../middleware/authenticate.js";
import permissions from "../../../middleware/permissions.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import formatApiResponse from "../../../utils/build-response.js";
import createServiceContext from "../../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns a registered OAuth client.",
		tags: ["integrations"],
		summary: "Get OAuth Client",
		responses: openApi.responses({
			dataSchema: oauthClientSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: oauthClientSchemas.getSingle.params,
		}),
	})),
	authenticate(),
	permissions([Permissions.IntegrationsRead]),
	validate("param", oauthClientSchemas.getSingle.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const getSingleRes = await serviceWrapper(oauthClientServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.fetch.error.name"),
				message: copy("server:core.routes.integrations.fetch.error.message"),
			},
		})(context, { id });
		if (getSingleRes.error) throw new LucidError(getSingleRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: getSingleRes.data }));
	},
);

export default getSingleController;
