import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/agent.js";
import { agentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import agentAccess from "../../middleware/agent-access.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getConversationsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Returns the user's own conversations, and conversations started by code routines on agents they manage.",
		tags: ["agent"],
		summary: "Get Agent Conversations",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getMultipleConversations.response,
			paginated: true,
		}),
		parameters: openApi.parameters({
			query: controllerSchemas.getMultipleConversations.query.string,
		}),
	})),
	authenticate(),
	agentAccess(),
	validate("query", controllerSchemas.getMultipleConversations.query.string),
	async (c) => {
		const context = createServiceContext(c);
		const query = await buildFormattedQuery(
			c,
			controllerSchemas.getMultipleConversations.query.formatted,
		);

		const conversations = await serviceWrapper(agentServices.getConversations, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, { userId: c.get("auth").id, query });
		if (conversations.error) throw new LucidError(conversations.error);

		c.status(200);

		return c.json(
			formatApiResponse(c, {
				data: conversations.data.data,
				pagination: {
					count: conversations.data.count,
					page: query.page,
					perPage: query.perPage,
				},
			}),
		);
	},
);

export default getConversationsController;
