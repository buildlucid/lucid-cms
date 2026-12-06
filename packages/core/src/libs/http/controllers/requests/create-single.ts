import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/requests.js";
import { requestServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Create an update, publish, unpublish or delete request for existing documents, with optional reviewers. Update requests copy each document's latest content into a proposal to edit, and publish requests copy the content they publish.",
		tags: ["requests"],
		summary: "Create Request",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createSingle.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.createSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.createSingle.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const result = await serviceWrapper(requestServices.createSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.requests.error.name"),
				message: copy("server:core.routes.requests.error.message"),
			},
		})(context, {
			type: body.type,
			title: body.title,
			description: body.description,
			documents: body.documents,
			reviewerIds: body.reviewerIds,
			locales: body.locales,
			user: c.get("auth"),
		});
		if (result.error) throw new LucidError(result.error);

		c.status(201);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default createSingleController;
