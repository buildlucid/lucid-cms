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

const getRoutineController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns a single agent routine.",
		tags: ["agent"],
		summary: "Get Agent Routine",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getRoutine.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getRoutine.params,
		}),
	})),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.getRoutine.params),
	async (c) => {
		const context = createServiceContext(c);
		const param = c.req.valid("param");

		const routine = await serviceWrapper(agentServices.getRoutine, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			id: param.id,
			userId: c.get("auth").id,
		});
		if (routine.error) throw new LucidError(routine.error);

		c.status(200);

		return c.json(formatApiResponse(c, { data: routine.data }));
	},
);

export default getRoutineController;
