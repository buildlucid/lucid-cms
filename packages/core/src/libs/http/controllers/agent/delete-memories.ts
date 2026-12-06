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
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const deleteMemoriesController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Deletes agent memories. Shared memories need the manage shared memories permission.",
		tags: ["agent"],
		summary: "Delete Agent Memories",
		responses: openApi.responses(),
		requestBody: openApi.requestBody(controllerSchemas.deleteMemories.body),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("json", controllerSchemas.deleteMemories.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");

		const deleted = await serviceWrapper(agentServices.deleteMemories, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, { userId: c.get("auth").id, ids: body.ids });
		if (deleted.error) throw new LucidError(deleted.error);

		c.status(204);

		return c.body(null);
	},
);

export default deleteMemoriesController;
