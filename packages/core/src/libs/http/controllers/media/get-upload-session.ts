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

const getUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Get resumable upload session state.",
		tags: ["media"],
		summary: "Get Upload Session",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getUploadSession.response,
		}),
		parameters: openApi.parameters({
			headers: { csrf: true },
			params: controllerSchemas.getUploadSession.params,
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.getUploadSession.params),
	async (c) => {
		const params = c.req.valid("param");
		const context = createServiceContext(c);

		const uploadSession = await serviceWrapper(mediaServices.getUploadSession, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.upload.session.error.name"),
				message: copy("server:core.routes.media.upload.session.error.message"),
			},
		})(context, {
			sessionId: params.sessionId,
			userId: c.get("auth").id,
		});
		if (uploadSession.error) throw new LucidError(uploadSession.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: uploadSession.data }));
	},
);

export default getUploadSessionController;
