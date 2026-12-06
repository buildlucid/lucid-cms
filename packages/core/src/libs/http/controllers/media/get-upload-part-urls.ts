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

const getUploadPartUrlsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Get upload URLs for resumable upload parts.",
		tags: ["media"],
		summary: "Get Upload Part URLs",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getUploadPartUrls.response,
		}),
		parameters: openApi.parameters({
			headers: { csrf: true },
			params: controllerSchemas.getUploadPartUrls.params,
		}),
		requestBody: openApi.requestBody(controllerSchemas.getUploadPartUrls.body),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.getUploadPartUrls.params),
	validate("json", controllerSchemas.getUploadPartUrls.body),
	async (c) => {
		const params = c.req.valid("param");
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const urls = await serviceWrapper(mediaServices.getUploadPartUrls, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.media.upload.session.error.name"),
				message: copy("server:core.routes.media.upload.session.error.message"),
			},
		})(context, {
			sessionId: params.sessionId,
			userId: c.get("auth").id,
			partNumbers: body.partNumbers,
		});
		if (urls.error) throw new LucidError(urls.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: urls.data }));
	},
);

export default getUploadPartUrlsController;
