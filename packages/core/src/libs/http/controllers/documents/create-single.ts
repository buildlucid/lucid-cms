import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/documents.js";
import { documentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import collectionPermissions from "../../middleware/collection-permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Create a single document for a given collection.",
		tags: ["documents"],
		summary: "Create Document",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createSingle.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createSingle.body),
		parameters: openApi.parameters({
			params: controllerSchemas.createSingle.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.createSingle.body),
	validate("param", controllerSchemas.createSingle.params),
	collectionPermissions("create"),
	async (c) => {
		const { bricks, fields } = c.req.valid("json");
		const { collectionKey } = c.req.valid("param");
		const context = createServiceContext(c);

		const documentId = await serviceWrapper(documentServices.upsertSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.document.create.error.name"),
				message: copy("server:core.routes.document.create.error.message"),
			},
		})(context, {
			collectionKey,
			userId: c.get("auth").id,
			authUser: c.get("auth"),
			bricks,
			fields,
		});
		if (documentId.error) throw new LucidError(documentId.error);

		c.status(201);
		return c.json(
			formatApiResponse(c, {
				data: {
					id: documentId.data,
				},
			}),
		);
	},
);

export default createSingleController;
