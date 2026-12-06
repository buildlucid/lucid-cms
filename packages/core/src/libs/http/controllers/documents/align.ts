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

const alignController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Align editable document content with latest or an environment, or propose aligning latest in a new update request.",
		tags: ["documents"],
		summary: "Align Document Version",
		responses: openApi.responses({
			dataSchema: controllerSchemas.align.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.align.body),
		parameters: openApi.parameters({
			params: controllerSchemas.align.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.align.params),
	validate("json", controllerSchemas.align.body),
	//* proposals take request edit access and latest takes update, which the service checks
	collectionPermissions("read"),
	async (c) => {
		const { collectionKey, id, versionId } = c.req.valid("param");
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const alignRes = await serviceWrapper(documentVersionServices.align, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.document.align.error.name"),
				message: copy("server:core.routes.document.align.error.message"),
			},
		})(context, {
			versionId: Number.parseInt(versionId, 10),
			user: c.get("auth"),
			...body,
			documentId: Number.parseInt(id, 10),
			collectionKey,
		});
		if (alignRes.error) throw new LucidError(alignRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: alignRes.data }));
	},
);

export default alignController;
