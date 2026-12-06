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

const createConversationController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Creates an empty conversation with an agent the user can use.",
		tags: ["agent"],
		summary: "Create Agent Conversation",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createConversation.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createConversation.body),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("json", controllerSchemas.createConversation.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const conversation = await serviceWrapper(
			agentServices.createConversation,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.agent.error.name"),
					message: copy("server:core.routes.agent.error.message"),
				},
			},
		)(context, {
			id: body.id,
			userId: c.get("auth").id,
			agentKey: body.agentKey,
			title: body.title,
			confirmationMode: body.confirmationMode,
			modelSelection: body.modelSelection,
		});
		if (conversation.error) throw new LucidError(conversation.error);

		c.status(201);

		return c.json(formatApiResponse(c, { data: conversation.data }));
	},
);

export default createConversationController;
