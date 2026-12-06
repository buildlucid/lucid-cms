import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/media.js";
import { mediaServices } from "../../../../services/index.js";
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

const completeUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Complete a resumable upload session.",
		tags: ["media"],
		summary: "Complete Upload Session",
		responses: openApi.responses({
			dataSchema: controllerSchemas.completeUploadSession.response,
		}),
		parameters: openApi.parameters({
			headers: { csrf: true },
			params: controllerSchemas.completeUploadSession.params,
		}),
		requestBody: openApi.requestBody(
			controllerSchemas.completeUploadSession.body,
		),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.completeUploadSession.params),
	validate("json", controllerSchemas.completeUploadSession.body),
	async (c) => {
		const params = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const completed = await serviceWrapper(
			mediaServices.completeUploadSession,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.media.upload.session.error.name"),
					message: copy(
						"server:core.routes.media.upload.session.error.message",
					),
				},
			},
		)(context, {
			sessionId: params.sessionId,
			userId: c.get("auth").id,
			parts: body.parts,
		});
		if (completed.error) throw new LucidError(completed.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: completed.data }));
	},
);

export default completeUploadSessionController;
