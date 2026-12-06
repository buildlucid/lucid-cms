import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/connection.js";
import { connectionServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const verifyController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Refreshes credentials if needed and verifies the Lucid connection.",
		tags: ["connection"],
		summary: "Verify Lucid Connection",
		responses: openApi.responses({
			dataSchema: controllerSchemas.verify.response,
		}),
		parameters: openApi.parameters({
			headers: { csrf: true },
		}),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.ConnectionUpdate]),
	async (c) => {
		const context = createServiceContext(c);
		const result = await serviceWrapper(connectionServices.verify, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.connection.error.name"),
				message: copy("server:core.connection.failed"),
			},
		})(context, {});
		if (result.error) throw new LucidError(result.error);

		c.header("Cache-Control", "private, no-store");
		c.header("Pragma", "no-cache");
		c.status(200);
		return c.json(formatApiResponse(c, { data: result.data }));
	},
);

export default verifyController;
