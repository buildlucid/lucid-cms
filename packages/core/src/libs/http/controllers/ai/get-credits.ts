import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/ai.js";
import { aiServices } from "../../../../services/index.js";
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

const getCreditsController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Returns the credits this CMS can spend through its Lucid connection, and when they reset.",
		tags: ["ai"],
		summary: "Get AI Credits",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getCredits.response,
		}),
	})),
	authenticate(),
	permissions([Permissions.SettingsRead]),
	async (c) => {
		const context = createServiceContext(c);

		const credits = await serviceWrapper(aiServices.getCredits, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.ai.credits.fetch.error.name"),
				message: copy("server:core.routes.ai.credits.fetch.error.message"),
			},
		})(context);
		if (credits.error) throw new LucidError(credits.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: credits.data }));
	},
);

export default getCreditsController;
