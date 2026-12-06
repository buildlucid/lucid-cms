import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/agent.js";
import { agentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import agentAccess from "../../middleware/agent-access.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const createUploadController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Registers an uploaded chat attachment as your personal media. It stays private and out of the media library until you move it there.",
		tags: ["agent"],
		summary: "Create Agent Upload",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createUpload.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createUpload.body),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("json", controllerSchemas.createUpload.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const media = await serviceWrapper(agentServices.createUpload, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			agentKey: body.agentKey,
			key: body.key,
			fileName: body.fileName,
			width: body.width,
			height: body.height,
			posterId: body.posterId,
			origin: body.origin,
			aiGenerationRequestId: body.aiGenerationRequestId,
			user: c.get("auth"),
		});
		if (media.error) throw new LucidError(media.error);

		c.status(201);

		return c.json(formatApiResponse(c, { data: media.data }));
	},
);

export default createUploadController;
