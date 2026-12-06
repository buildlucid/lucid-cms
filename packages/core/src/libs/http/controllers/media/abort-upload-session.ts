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

const abortUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Abort a resumable upload session.",
		tags: ["media"],
		summary: "Abort Upload Session",
		parameters: openApi.parameters({
			headers: { csrf: true },
			params: controllerSchemas.abortUploadSession.params,
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.abortUploadSession.params),
	async (c) => {
		const params = c.req.valid("param");
		const context = createServiceContext(c);

		const aborted = await serviceWrapper(mediaServices.abortUploadSession, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.upload.session.error.name"),
				message: copy("server:core.routes.media.upload.session.error.message"),
			},
		})(context, {
			sessionId: params.sessionId,
			userId: c.get("auth").id,
		});
		if (aborted.error) throw new LucidError(aborted.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: aborted.data }));
	},
);

export default abortUploadSessionController;
