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

const createRoutineController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Creates an agent routine that runs on a schedule.",
		tags: ["agent"],
		summary: "Create Agent Routine",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createRoutine.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createRoutine.body),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("json", controllerSchemas.createRoutine.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const routine = await serviceWrapper(agentServices.createRoutine, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			userId: c.get("auth").id,
			agentKey: body.agentKey,
			label: body.label,
			instructions: body.instructions,
			schedule: body.schedule,
			events: body.events,
			enabled: body.enabled,
			toolSettings: body.toolSettings,
			modelSelection: body.modelSelection,
			conversationMode: body.conversationMode,
		});
		if (routine.error) throw new LucidError(routine.error);

		c.status(201);

		return c.json(formatApiResponse(c, { data: routine.data }));
	},
);

export default createRoutineController;
