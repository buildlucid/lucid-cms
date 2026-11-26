import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/settings.js";
import { settingServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openAPI from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatAPIResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSettingsController = factory.createHandlers(
	openAPI.describeRoute(() => ({
		description:
			"Returns CMS details and settings, such as media storage use and which features are on.",
		tags: ["settings"],
		summary: "Get Settings",
		responses: openAPI.responses({
			dataSchema: controllerSchemas.getSettings.response,
		}),
		parameters: openAPI.parameters({
			query: controllerSchemas.getSettings.query.string,
		}),
	})),
	authenticate(),
	validate("query", controllerSchemas.getSettings.query.string),
	async (c) => {
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.getSettings.query.formatted,
		);
		const context = createServiceContext(c);

		const settings = await serviceWrapper(settingServices.getSettings, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.settings.fetch.error.name"),
				message: copy("server:core.routes.settings.fetch.error.message"),
			},
		})(context, {
			includes: formattedQuery.include,
			authUser: c.get("auth"),
		});
		if (settings.error) throw new LucidError(settings.error);

		c.status(200);
		return c.json(
			formatAPIResponse(c, {
				data: settings.data,
			}),
		);
	},
);

export default getSettingsController;
