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

const updateMemoryController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Changes an agent memory's text or scope. Shared memories need the manage shared memories permission.",
		tags: ["agent"],
		summary: "Update Agent Memory",
		responses: openApi.responses({
			dataSchema: controllerSchemas.updateMemory.response,
		}),
		requestBody: openApi.requestBody(controllerSchemas.updateMemory.body),
		parameters: openApi.parameters({
			params: controllerSchemas.updateMemory.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.updateMemory.params),
	validate("json", controllerSchemas.updateMemory.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");
		const param = c.req.valid("param");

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
			replaces: [param.id],
		});
		if (memory.error) throw new LucidError(memory.error);

		c.status(200);

		return c.json(formatApiResponse(c, { data: memory.data }));
	},
);

export default updateMemoryController;
