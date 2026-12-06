import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/requests.js";
import { requestServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getOverviewController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Counts the open requests you can see.",
		tags: ["requests"],
		summary: "Get Request Overview",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getOverview.response,
		}),
	})),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);

		const result = await serviceWrapper(requestServices.getOverview, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.requests.error.name"),
				message: copy("server:core.routes.requests.error.message"),
			},
		})(context, {
			user: c.get("auth"),
		});
		if (result.error) throw new LucidError(result.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default getOverviewController;
