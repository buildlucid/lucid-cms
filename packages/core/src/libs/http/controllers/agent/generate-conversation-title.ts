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

const generateConversationTitleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Suggests a title from the conversation's saved messages.",
		tags: ["agent"],
		summary: "Generate Agent Conversation Title",
		responses: openApi.responses({
			dataSchema: controllerSchemas.generateConversationTitle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.generateConversationTitle.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.generateConversationTitle.params),
	async (c) => {
		const context = createServiceContext(c);
		const param = c.req.valid("param");

		const result = await serviceWrapper(
			agentServices.generateConversationTitle,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.agent.error.name"),
					message: copy("server:core.routes.agent.error.message"),
				},
			},
		)(context, { id: param.id, userId: c.get("auth").id });
		if (result.error) throw new LucidError(result.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default generateConversationTitleController;
