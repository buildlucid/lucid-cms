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
import buildFormattedQuery from "../../utils/build-formatted-query.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const getMultipleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Returns multiple emails based on the query parameters.",
		tags: ["emails"],
		summary: "Get Multiple Emails",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getMultiple.response,
			paginated: true,
		}),
		parameters: openApi.parameters({
			query: controllerSchemas.getMultiple.query.string,
		}),
	})),
	authenticate(),
	permissions([Permissions.EmailsRead]),
	validate("query", controllerSchemas.getMultiple.query.string),
	async (c) => {
		const context = createServiceContext(c);
		const formattedQuery = await buildFormattedQuery(
			c,
			controllerSchemas.getMultiple.query.formatted,
		);

		const emails = await serviceWrapper(emailServices.getMultiple, {
			transaction: false,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.email.fetch.error.name"),
				message: copy("server:core.routes.email.fetch.error.message"),
			},
		})(context, {
			query: formattedQuery,
			authUser: c.get("auth"),
		});
		if (emails.error) throw new LucidError(emails.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: emails.data.data,
				pagination: {
					count: emails.data.count,
					page: formattedQuery.page,
					perPage: formattedQuery.perPage,
				},
			}),
		);
	},
);

export default getMultipleController;
