import { createFactory } from "hono/factory";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const clearKvController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Clears the KV store, invalidating cached data.",
		tags: ["settings"],
		summary: "Clear KV",
		responses: openApi.responses(),
		parameters: openApi.parameters({ headers: { csrf: true } }),
	})),
	validateCsrf(),
	authenticate(),
	permissions([Permissions.CacheClear]),
	async (c) => {
		const context = createServiceContext(c);
		await context.kv.clear(context);

		c.status(204);
		return c.body(null);
	},
);

export default clearKvController;
