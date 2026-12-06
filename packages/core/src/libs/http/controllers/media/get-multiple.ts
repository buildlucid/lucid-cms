import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/media.js";
import { mediaServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getMultipleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns media items, with filters, sorting and pagination.",
		tags: ["media"],
		summary: "Get Multiple Media",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getMultiple.response,
			paginated: true,
		}),
		parameters: openApi.parameters({
			query: controllerSchemas.getMultiple.query.string,
		}),
	})),
	authenticate(),
	validate("query", controllerSchemas.getMultiple.query.string),
	async (c) => {
		const context = createServiceContext(c);
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.getMultiple.query.formatted,
			{
				nullableFields: ["folderId"],
			},
		);

		const media = await serviceWrapper(mediaServices.getMultiple, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.fetch.error.name"),
				message: copy("server:core.routes.media.fetch.error.message"),
			},
		})(context, {
			query: formattedQuery,
			actor: { type: "user", user: c.get("auth") },
		});
		if (media.error) throw new LucidError(media.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: media.data.data,
				pagination: {
					count: media.data.count,
					page: formattedQuery.page,
					perPage: formattedQuery.perPage,
				},
			}),
		);
	},
);

export default getMultipleController;
