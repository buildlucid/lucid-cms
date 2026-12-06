import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/agent.js";
import { agentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const cancelRunController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Stops an agent run.",
		tags: ["agent"],
		summary: "Cancel Agent Run",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.cancelRun.params,
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.cancelRun.params),
	async (c) => {
		const context = createServiceContext(c);
		const param = c.req.valid("param");

		const canceled = await serviceWrapper(agentServices.cancelRun, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			runId: param.id,
			userId: c.get("auth").id,
		});
		if (canceled.error) throw new LucidError(canceled.error);

		c.status(204);

		return c.body(null);
	},
);

export default cancelRunController;
