import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/locales.js";
import { localeServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getAllController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns all content locales.",
		tags: ["locales"],
		summary: "Get All Locales",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getAll.response,
		}),
	})),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);

		const locales = await serviceWrapper(localeServices.getAll, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.locale.fetch.error.name"),
				message: copy("server:core.routes.locale.fetch.error.message"),
			},
		})(context);
		if (locales.error) throw new LucidError(locales.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: locales.data,
			}),
		);
	},
);

export default getAllController;
