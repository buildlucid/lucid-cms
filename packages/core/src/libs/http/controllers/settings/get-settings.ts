import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/settings.js";
import { settingServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSettingsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Returns CMS details and settings, such as media storage use and which features are on.",
		tags: ["settings"],
		summary: "Get Settings",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSettings.response,
		}),
		parameters: openApi.parameters({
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
			formatApiResponse(c, {
				data: settings.data,
			}),
		);
	},
);

export default getSettingsController;
