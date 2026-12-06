import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/agent-memories.js";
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

const createMemoryController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Adds an agent memory. Shared memories need the manage shared memories permission.",
		tags: ["agent"],
		summary: "Create Agent Memory",
		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createMemory.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.createMemory.body),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("json", controllerSchemas.createMemory.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const memory = await serviceWrapper(agentServices.saveMemory, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			userId: c.get("auth").id,
			scope: body.scope,
			content: body.content,
			replaces: [],
		});
		if (memory.error) throw new LucidError(memory.error);

		c.status(201);

		return c.json(formatApiResponse(c, { data: memory.data }));
	},
);

export default createMemoryController;
