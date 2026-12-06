import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/email.js";
import { emailServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import authenticate from "../../middleware/authenticate.js";
import permissions from "../../middleware/permissions.js";
import rateLimiter from "../../middleware/rate-limiter.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const resendSingleController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Resends the email with the given ID.",
		tags: ["emails"],
		summary: "Resend Email",
		responses: openApi.responses({
			dataSchema: controllerSchemas.resendSingle.response,
		}),
		parameters: openApi.parameters({
			params: controllerSchemas.resendSingle.params,
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	rateLimiter({
		mode: "user",
		limit: constants.rateLimit.scopes.sensitive.limit,
		scope: constants.rateLimit.scopes.sensitive.scopeKey,
		windowMs: 60_000,
	}),
	permissions([Permissions.EmailsSend]),
	validate("param", controllerSchemas.resendSingle.params),
	async (c) => {
		const { id } = c.req.valid("param");
		const context = createServiceContext(c);

		const emailRes = await serviceWrapper(emailServices.resendSingle, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.email.resend.error.name"),
				message: copy("server:core.routes.email.resend.error.message"),
			},
		})(context, {
			id: Number.parseInt(id, 10),
			authUser: c.get("auth"),
		});
		if (emailRes.error) throw new LucidError(emailRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: emailRes.data,
			}),
		);
	},
);

export default resendSingleController;
