import { createFactory } from "hono/factory";
import {
	controllerSchemas,
	documentRefsResponseSchema,
} from "../../../../schemas/documents.js";
import { documentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import collectionPermissions from "../../middleware/collection-permissions.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getMultipleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Get multiple document entries for a given collection and version.",
		tags: ["documents"],
		summary: "Get Multiple Documents",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getMultiple.response,
			refsSchema: documentRefsResponseSchema,
			paginated: true,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getMultiple.params,
			query: controllerSchemas.getMultiple.query.string,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getMultiple.params),
	validate("query", controllerSchemas.getMultiple.query.string),
	collectionPermissions("read"),
	async (c) => {
		const { collectionKey, version } = c.req.valid("param");
		const context = createServiceContext(c);
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.getMultiple.query.formatted,
		);

		const documents = await serviceWrapper(documentServices.getMultiple, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.document.fetch.error.name"),
				message: copy("server:core.routes.document.fetch.error.message"),
			},
		})(context, {
			collectionKey,
			version,
			query: formattedQuery,
			user: c.get("auth"),
		});
		if (documents.error) throw new LucidError(documents.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: documents.data.documents,
				refs: documents.data.refs,
				pagination: {
					count: documents.data.count,
					page: formattedQuery.page,
					perPage: formattedQuery.perPage,
				},
			}),
		);
	},
);

export default getMultipleController;
