import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/agent.js";
import { agentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getDefinitionsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Returns the agents the person may use and their available chat details.",
		tags: ["agent"],
		summary: "Get Agent Definitions",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getDefinitions.response,
		}),
	})),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);

		const definitions = await serviceWrapper(agentServices.getDefinitions, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, { authUser: c.get("auth") });
		if (definitions.error) throw new LucidError(definitions.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: definitions.data }));
	},
);

export default getDefinitionsController;
