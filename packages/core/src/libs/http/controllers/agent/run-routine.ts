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

const runRoutineController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Starts a routine run now using its chat history setting. The run continues in the background.",
		tags: ["agent"],
		summary: "Run Agent Routine",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.runRoutine.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.runRoutine.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(true),
	validate("param", controllerSchemas.runRoutine.params),
	async (c) => {
		const context = createServiceContext(c);
		const param = c.req.valid("param");

		const run = await serviceWrapper(agentServices.runRoutine, {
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
		if (run.error) throw new LucidError(run.error);

		c.status(201);

		return c.json(formatApiResponse(c, { data: run.data }));
	},
);

export default runRoutineController;
