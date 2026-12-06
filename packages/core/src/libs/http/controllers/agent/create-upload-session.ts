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

const createUploadSessionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Starts a private upload for a file attached to an agent chat. Continue it with the media upload session routes, then register it with the chat upload route.",
		tags: ["agent"],
		summary: "Create Agent Upload Session",
		responses: openApi.responses({
			dataSchema: controllerSchemas.createUploadSession.response,
		}),
		requestBody: openApi.requestBody(
			controllerSchemas.createUploadSession.body,
		),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("json", controllerSchemas.createUploadSession.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const session = await serviceWrapper(agentServices.createUploadSession, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			agentKey: body.agentKey,
			fileName: body.fileName,
			mimeType: body.mimeType,
			size: body.size,
			userId: c.get("auth").id,
		});
		if (session.error) throw new LucidError(session.error);

		c.status(200);

		return c.json(formatApiResponse(c, { data: session.data }));
	},
);

export default createUploadSessionController;
