import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/roles.js";
import { roleServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const createSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Create a single role with the given name and permission groups.",
		tags: ["roles"],
		summary: "Create Role",

		responses: openApi.responses({
			status: 201,
			dataSchema: controllerSchemas.createSingle.response,
		}),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
		requestBody: openApi.requestBody(controllerSchemas.createSingle.body),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.RolesCreate]),
	validate("json", controllerSchemas.createSingle.body),
	async (c) => {
		const body = c.req.valid("json");
		const context = createServiceContext(c);

		const roleId = await serviceWrapper(roleServices.createSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.roles.create.error.name"),
				message: copy("server:core.routes.roles.create.error.message"),
			},
		})(context, {
			name: body.name,
			description: body.description,
			requireTwoFactor: body.requireTwoFactor,
			permissions: body.permissions,
			auth: c.get("auth"),
		});
		if (roleId.error) throw new LucidError(roleId.error);

		const role = await serviceWrapper(roleServices.getSingle, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.roles.fetch.error.name"),
				message: copy("server:core.routes.roles.fetch.error.message"),
			},
		})(context, {
			id: roleId.data,
		});
		if (role.error) throw new LucidError(role.error);

		c.status(201);
		return c.json(
			formatApiResponse(c, {
				data: role.data,
			}),
		);
	},
);

export default createSingleController;
