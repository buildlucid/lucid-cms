import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/users.js";
import { userServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const restoreMultipleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Restore multiple users by IDs.",
		tags: ["users"],
		summary: "Restore Multiple Users",
		responses: openApi.responses(),
		requestBody: openApi.requestBody(controllerSchemas.restoreMultiple.body),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.UsersUpdate]),
	validate("json", controllerSchemas.restoreMultiple.body),
	async (c) => {
		const { ids } = c.req.valid("json");
		const context = createServiceContext(c);

		const restoreRes = await serviceWrapper(userServices.restoreMultiple, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.user.update.error.name"),
				message: copy("server:core.routes.user.update.error.message"),
			},
		})(context, { ids, auth: c.get("auth") });
		if (restoreRes.error) throw new LucidError(restoreRes.error);

		c.status(204);
		return c.body(null);
	},
);

export default restoreMultipleController;
