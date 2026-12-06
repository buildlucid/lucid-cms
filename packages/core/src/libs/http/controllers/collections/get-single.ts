import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/collections.js";
import { collectionServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import collectionPermissions from "../../middleware/collection-permissions.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Returns a single collection with its fields, bricks and settings.",
		tags: ["collections"],
		summary: "Get Collection",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getSingle.params,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getSingle.params),
	collectionPermissions("read"),
	async (c): Promise<Response> => {
		const { key } = c.req.valid("param");
		const context = createServiceContext(c);

		const collectionRes = await serviceWrapper(collectionServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.collection.fetch.error.name"),
				message: copy("server:core.routes.collection.fetch.error.message"),
			},
		})(context, {
			key,
			user: c.get("auth"),
		});
		if (collectionRes.error) throw new LucidError(collectionRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: collectionRes.data,
			}),
		);
	},
);

export default getSingleController;
