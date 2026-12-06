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
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const updateInputController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Edits, cancels or steers pending input, or resumes the queue.",
		tags: ["agent"],
		summary: "Update Agent Input",
		responses: openApi.responses(),
		requestBody: openApi.requestBody(controllerSchemas.updateInput.body),
		parameters: openApi.parameters({
			params: controllerSchemas.updateInput.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.updateInput.params),
	validate("json", controllerSchemas.updateInput.body),
	async (c) => {
		const context = createServiceContext(c);
		const body = c.req.valid("json");
		const param = c.req.valid("param");

		const result = await serviceWrapper(agentServices.updateInput, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			conversationId: param.id,
			userId: c.get("auth").id,
			action: body,
		});
		if (result.error) throw new LucidError(result.error);

		return c.body(null, 204);
	},
);
export default updateInputController;
