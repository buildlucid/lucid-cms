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
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getToolDetailsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns the saved input and output of one tool call.",
		tags: ["agent"],
		summary: "Get Agent Tool Details",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getToolDetails.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getToolDetails.params,
		}),
	})),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.getToolDetails.params),
	async (c) => {
		const context = createServiceContext(c);
		const param = c.req.valid("param");

		const details = await serviceWrapper(agentServices.getToolDetails, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			conversationId: param.id,
			messageId: param.messageId,
			toolCallId: param.toolCallId,
			userId: c.get("auth").id,
		});
		if (details.error) throw new LucidError(details.error);

		c.status(200);

		return c.json(formatApiResponse(c, { data: details.data }));
	},
);

export default getToolDetailsController;
