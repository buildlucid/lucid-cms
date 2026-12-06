import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/integrations.js";
import { integrationServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getAllController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns integrations based on the query parameters.",
		tags: ["integrations"],
		summary: "Get All Integrations",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getAll.response,
			paginated: true,
		}),
		parameters: openApi.parameters({
			query: controllerSchemas.getAll.query.string,
		}),
	})),
	authenticate(),
	permissions([Permissions.IntegrationsRead]),
	validate("query", controllerSchemas.getAll.query.string),
	async (c) => {
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.getAll.query.formatted,
		);
		const context = createServiceContext(c);
		const getAllRes = await serviceWrapper(integrationServices.getAll, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.integrations.fetch.error.name"),
				message: copy("server:core.routes.integrations.fetch.error.message"),
			},
		})(context, {
			query: formattedQuery,
			userId: null,
		});
		if (getAllRes.error) throw new LucidError(getAllRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: getAllRes.data.data,
				pagination: {
					count: getAllRes.data.count,
					page: formattedQuery.page,
					perPage: formattedQuery.perPage,
				},
			}),
		);
	},
);

export default getAllController;
