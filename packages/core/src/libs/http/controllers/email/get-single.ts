import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/email.js";
import { emailServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns a single email by its ID.",
		tags: ["emails"],
		summary: "Get Email",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getSingle.params,
		}),
	})),
	authenticate(),
	permissions([Permissions.EmailsRead]),
	validate("param", controllerSchemas.getSingle.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const email = await serviceWrapper(emailServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.email.fetch.error.name"),
				message: copy("server:core.routes.email.fetch.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
			renderTemplate: true,
			authUser: c.get("auth"),
		});
		if (email.error) throw new LucidError(email.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: email.data,
			}),
		);
	},
);

export default getSingleController;
