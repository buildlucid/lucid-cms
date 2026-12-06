import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/agent.js";
import getAccessibleRun from "../../../../services/agent/helpers/get-accessible-run.js";
import { agentServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import agentAccess from "../../middleware/agent-access.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import streamEvents from "../../utils/agent-stream-events.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const watchRunController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Streams a run's saved replies as server-sent events while it executes in the background.",
		tags: ["agent"],
		summary: "Watch Agent Run",
		responses: openApi.responses({ stream: true }),
		parameters: openApi.parameters({
			params: controllerSchemas.watchRun.params,
		}),
	})),
	authenticate(),
	agentAccess(),
	validate("param", controllerSchemas.watchRun.params),
	async (c) => {
		const context = createServiceContext(c);
		const param = c.req.valid("param");

		const run = await serviceWrapper(getAccessibleRun, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.agent.error.name"),
				message: copy("server:core.routes.agent.error.message"),
			},
		})(context, {
			runId: param.id,
			userId: c.get("auth").id,
		});
		if (run.error) throw new LucidError(run.error);
		c.header(constants.headers.agentRunId, run.data.id);

		//* An agent runner executes runs, so it also holds their live events
		const watch = context.agentRunner?.watch ?? agentServices.watchRun;

		return streamEvents(c, (stream) =>
			serviceWrapper(watch, {
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.agent.error.name"),
					message: copy("server:core.routes.agent.error.message"),
				},
			})(context, {
				runId: run.data.id,
				cursor: c.req.header("Last-Event-ID"),
				...stream,
			}),
		);
	},
);

export default watchRunController;
