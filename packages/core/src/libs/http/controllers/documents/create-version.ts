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

const createVersionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Create a new version for a single document for a given collection key and document ID.",
		tags: ["documents"],
		summary: "Create Document Version",
		responses: openApi.responses({
			dataSchema: controllerSchemas.createVersion.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createVersion.body),
		parameters: openApi.parameters({
			params: controllerSchemas.createVersion.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.createVersion.body),
	validate("param", controllerSchemas.createVersion.params),
	collectionPermissions("update"),
	async (c) => {
		const { bricks, fields, baseContentId, editorTabId } = c.req.valid("json");
		const { collectionKey, id } = c.req.valid("param");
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
			documentId: Number.parseInt(id, 10),
			bricks,
			fields,
			baseContentId,
			editorTabId,
		});
		if (documentId.error) throw new LucidError(documentId.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: {
					id: documentId.data,
				},
			}),
		);
	},
);

export default createVersionController;
