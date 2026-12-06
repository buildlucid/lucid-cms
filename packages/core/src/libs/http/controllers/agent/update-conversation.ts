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

const updateConversationController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Renames an agent conversation.",
		tags: ["agent"],
		summary: "Update Agent Conversation",
		responses: openApi.responses({
			dataSchema: controllerSchemas.updateConversation.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.updateConversation.body),
		parameters: openApi.parameters({
			params: controllerSchemas.updateConversation.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.updateConversation.params),
	validate("json", controllerSchemas.updateConversation.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");
		const param = c.req.valid("param");

		const conversation = await serviceWrapper(
			agentServices.updateConversation,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.agent.error.name"),
					message: copy("server:core.routes.agent.error.message"),
				},
			},
		)(context, {
			id: param.id,
			userId: c.get("auth").id,
			title: body.title,
			confirmationMode: body.confirmationMode,
			modelSelection: body.modelSelection,
		});
		if (conversation.error) throw new LucidError(conversation.error);

		c.status(200);

		return c.json(formatApiResponse(c, { data: conversation.data }));
	},
);

export default updateConversationController;
