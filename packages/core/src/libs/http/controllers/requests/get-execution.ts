import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/requests.js";
import { requestServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getExecutionController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Get the current publication attempt for a request.",
		tags: ["requests"],
		summary: "Get Request Execution",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getExecution.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getExecution.params,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getExecution.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const result = await serviceWrapper(requestServices.getExecution, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.requests.error.name"),
				message: copy("server:core.routes.requests.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
			user: c.get("auth"),
		});
		if (result.error) throw new LucidError(result.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default getExecutionController;
