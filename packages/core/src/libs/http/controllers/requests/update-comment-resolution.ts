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
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const updateCommentResolutionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Resolve or close a comment, or reopen it.",
		tags: ["requests"],
		summary: "Update Request Comment Resolution",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.updateCommentResolution.params,
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(
			controllerSchemas.updateCommentResolution.body,
		),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.updateCommentResolution.params),
	validate("json", controllerSchemas.updateCommentResolution.body),
	async (c) => {
		const { id, commentId } = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const result = await serviceWrapper(
			requestServices.updateCommentResolution,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.requests.error.name"),
					message: copy("server:core.routes.requests.error.message"),
				},
			},
		)(context, {
			id: Number.parseInt(id, 10),
			commentId: Number.parseInt(commentId, 10),
			resolution: body.resolution,
			user: c.get("auth"),
		});
		if (result.error) throw new LucidError(result.error);

		c.status(204);
		return c.body(null);
	},
);

export default updateCommentResolutionController;
