import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/documents.js";
import { documentVersionServices } from "../../../../services/index.js";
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

const updateVersionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Update a single document version for a given collection key and document ID.",
		tags: ["documents"],
		summary: "Update Document Version",
		responses: openApi.responses({
			dataSchema: controllerSchemas.updateVersion.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.updateVersion.body),
		parameters: openApi.parameters({
			params: controllerSchemas.updateVersion.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.updateVersion.body),
	validate("param", controllerSchemas.updateVersion.params),
	//* proposals follow their request's edit access, and latest needs update access, so the service checks writes
	collectionPermissions("read"),
	async (c) => {
		const { bricks, fields, baseContentId, editorTabId } = c.req.valid("json");
		const { collectionKey, id, versionId } = c.req.valid("param");
		const context = createServiceContext(c);

		const updateRes = await serviceWrapper(
			documentVersionServices.updateSingle,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.document.update.error.name"),
					message: copy("server:core.routes.document.update.error.message"),
				},
			},
		)(context, {
			collectionKey,
			userId: c.get("auth").id,
			authUser: c.get("auth"),
			documentId: Number.parseInt(id, 10),
			versionId: Number.parseInt(versionId, 10),
			bricks,
			fields,
			baseContentId,
			editorTabId,
		});
		if (updateRes.error) throw new LucidError(updateRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: updateRes.data,
			}),
		);
	},
);

export default updateVersionController;
