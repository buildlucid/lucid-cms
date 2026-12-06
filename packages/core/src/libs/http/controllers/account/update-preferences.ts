import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/account.js";
import { accountServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const updatePreferencesController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Update the authenticated user's admin preferences. Each top-level key sent replaces the stored value.",
		tags: ["account"],
		summary: "Update Preferences",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			headers: { csrf: true },
		}),
		requestBody: openApi.requestBody(controllerSchemas.updatePreferences.body),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.updatePreferences.body),
	async (c) => {
		const preferences = c.req.valid("json");
		const context = createServiceContext(c);

		const result = await serviceWrapper(accountServices.updatePreferences, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.user.preferences.update.error.name"),
				message: copy(
					"server:core.routes.user.preferences.update.error.message",
				),
			},
		})(context, {
			userId: c.get("auth").id,
			preferences,
		});
		if (result.error) throw new LucidError(result.error);

		c.status(204);
		return c.body(null);
	},
);

export default updatePreferencesController;
