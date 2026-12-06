import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/locales.js";
import { localeServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns a single locale based on the given code.",
		tags: ["locales"],
		summary: "Get Locale",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getSingle.params,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getSingle.params),
	async (c) => {
		const { code } = c.req.valid("param");
		const context = createServiceContext(c);

		const localeRes = await serviceWrapper(localeServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.locale.fetch.error.name"),
				message: copy("server:core.routes.locale.fetch.error.message"),
			},
		})(context, {
			code,
		});
		if (localeRes.error) throw new LucidError(localeRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: localeRes.data,
			}),
		);
	},
);

export default getSingleController;
