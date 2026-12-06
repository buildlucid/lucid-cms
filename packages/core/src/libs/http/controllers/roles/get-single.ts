import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/roles.js";
import { roleServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { RoleReadRequirement } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns a single role based on the given ID.",
		tags: ["roles"],
		summary: "Get Role",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.getSingle.params,
		}),
	})),
	authenticate(),
	validate("param", controllerSchemas.getSingle.params),
	permissions(RoleReadRequirement),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const role = await serviceWrapper(roleServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.roles.fetch.error.name"),
				message: copy("server:core.routes.roles.fetch.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
		});
		if (role.error) throw new LucidError(role.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: role.data,
			}),
		);
	},
);

export default getSingleController;
