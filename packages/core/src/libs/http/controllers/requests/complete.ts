import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/requests.js";
import { requestServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const completeController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Queue completion of an approved request, which publishes or creates each of its documents. Poll the request execution endpoint for the result.",
		tags: ["requests"],
		summary: "Complete Request",
		responses: openApi.responses({
			status: 202,
			dataSchema: controllerSchemas.complete.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.complete.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	validate("param", controllerSchemas.complete.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const result = await serviceWrapper(requestServices.complete, {
			transaction: true,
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

		c.status(202);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default completeController;
