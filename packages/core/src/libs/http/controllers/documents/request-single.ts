import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/documents.js";
import { requestServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import type { ServiceContext } from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const requestSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Request a new document through a create request. The document is only created once the request is approved and completed.",
		tags: ["documents"],
		summary: "Request Document",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.requestSingle.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.requestSingle.body),
		parameters: openApi.parameters({
			params: controllerSchemas.requestSingle.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.requestSingle.body),
	validate("param", controllerSchemas.requestSingle.params),
	async (c) => {
		const body = c.req.valid("json");
		const { collectionKey } = c.req.valid("param");
		const context = createServiceContext(c);

		const result = await serviceWrapper(
			(context: ServiceContext) =>
				requestServices.createSingle(context, {
					type: "create",
					title: body.title,
					description: body.description,
					reviewerIds: body.reviewerIds,
					document: { collectionKey, bricks: body.bricks, fields: body.fields },
					user: c.get("auth"),
				}),
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.document.request.error.name"),
					message: copy("server:core.routes.document.request.error.message"),
				},
			},
		)(context);
		if (result.error) throw new LucidError(result.error);

		c.status(201);
		return c.json(
			formatApiResponse(c, {
				data: { id: result.data.document.id, requestId: result.data.id },
			}),
		);
	},
);

export default requestSingleController;
