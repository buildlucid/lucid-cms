import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/translations.js";
import { translationServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSettingsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Get the glossary and style notes that every translation follows.",
		tags: ["translations"],
		summary: "Get Translation Settings",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSettings.response,
		}),
	})),
	authenticate(),
	permissions([Permissions.SettingsRead]),
	async (c) => {
		const context = createServiceContext(c);

		const result = await serviceWrapper(translationServices.getSettings, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.translations.error.name"),
				message: copy("server:core.routes.translations.error.message"),
			},
		})(context);
		if (result.error) throw new LucidError(result.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default getSettingsController;
