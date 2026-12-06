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
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const restoreMultipleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Restore multiple documents for a given collection.",
		tags: ["documents"],
		summary: "Restore Multiple Documents",
		responses: openApi.responses(),
		requestBody: openApi.requestBody(controllerSchemas.restoreMultiple.body),
		parameters: openApi.parameters({
			params: controllerSchemas.restoreMultiple.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.restoreMultiple.params),
	validate("json", controllerSchemas.restoreMultiple.body),
	collectionPermissions("update"),
	async (c) => {
		const { collectionKey } = c.req.valid("param");
		const { ids } = c.req.valid("json");
		const context = createServiceContext(c);

		const restoreRes = await serviceWrapper(documentServices.restoreMultiple, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.document.update.error.name"),
				message: copy("server:core.routes.document.update.error.message"),
			},
		})(context, {
			ids,
			collectionKey,
			userId: c.get("auth").id,
		});
		if (restoreRes.error) throw new LucidError(restoreRes.error);

		c.status(204);
		return c.body(null);
	},
);

export default restoreMultipleController;
