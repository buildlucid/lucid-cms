import { createFactory } from "hono/factory";
import { controllerSchemas } from "../../../../schemas/permissions.js";
import { LucidError } from "../../../../utils/errors/index.js";
import collections from "../../../collection/collections.js";
import { permissionsFormatter } from "../../../formatters/index.js";
import { getGrantablePermissionRegistry } from "../../../permission/registry.js";
import authenticate from "../../middleware/authenticate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getAllController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns a list of all permissions available for users.",
		tags: ["permissions"],
		summary: "Get All Permissions",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getAll.response,
		}),
	})),
	authenticate(),
	async (c) => {
		const context = createServiceContext(c);
		const collectionsRes = await collections.getAll(context, {});
		if (collectionsRes.error) {
			throw new LucidError(collectionsRes.error);
		}

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: permissionsFormatter.formatMultiple({
					permissions: getGrantablePermissionRegistry(context.config),
				}),
			}),
		);
	},
);

export default getAllController;
