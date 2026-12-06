import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/transfer.js";
import { transferServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const checkImportController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Checks an export file without saving anything, returning each entry's planned outcome in the order to import them.",
		tags: ["transfer"],
		summary: "Check Import",
		responses: openApi.responses({
			dataSchema: controllerSchemas.checkImport.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.checkImport.body),
	})),
	validateCsrf(),
	authenticate(),
	validate("json", controllerSchemas.checkImport.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const checkRes = await serviceWrapper(transferServices.checkImport, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.transfer.check.error.name"),
				message: copy("server:core.routes.transfer.check.error.message"),
			},
		})(context, {
			actor: { type: "user", userId: c.get("auth").id },
			file: body.file,
			mode: body.mode,
		});
		if (checkRes.error) throw new LucidError(checkRes.error);

		c.status(200);
		return c.json(formatApiResponse(c, { data: checkRes.data }));
	},
);

export default checkImportController;
