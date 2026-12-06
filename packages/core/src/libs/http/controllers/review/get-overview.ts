import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/review.js";
import { reviewServices } from "../../../../services/index.js";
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
		description:
			"Get open request counts, and how each readable collection's documents in every environment compare to latest.",
		tags: ["review"],
		summary: "Get Review Overview",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getOverview.response,
		}),
	})),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);
		const overview = await serviceWrapper(reviewServices.getOverview, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.review.error.name"),
				message: copy("server:core.routes.review.error.message"),
			},
		})(context, {
			user: c.get("auth"),
		});
		if (overview.error) throw new LucidError(overview.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: overview.data }));
	},
);

export default getOverviewController;
