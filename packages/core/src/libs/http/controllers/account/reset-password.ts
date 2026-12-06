import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/account.js";
import { accountServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import rateLimiter from "../../middleware/rate-limiter.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import validate from "../../middleware/validate.js";
import verifyCaptcha from "../../middleware/verify-captcha.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";

const factory = createFactory();

const resetPasswordController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Sets a new password with the token from a password reset email.",
		tags: ["account"],
		summary: "Reset Password",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
				captcha: false,
			},
			params: controllerSchemas.resetPassword.params,
		}),
		requestBody: openApi.requestBody(controllerSchemas.resetPassword.body),
	})),
	validateCsrf(),
	rateLimiter({
		mode: "ip",
		limit: constants.rateLimit.scopes.sensitive.limit,
		scope: constants.rateLimit.scopes.sensitive.scopeKey,
		windowMs: 60_000,
	}),
	verifyCaptcha("resetPassword"),
	validate("param", controllerSchemas.resetPassword.params),
	validate("json", controllerSchemas.resetPassword.body),
	async (c) => {
		const { token } = c.req.valid("param");
		const { password } = c.req.valid("json");
		const context = createServiceContext(c);

		const resetPassword = await serviceWrapper(accountServices.resetPassword, {
			transaction: true,
			defaultError: {
				type: "basic",
				name: copy("server:core.routes.reset.password.error.name"),
				message: copy("server:core.routes.reset.password.error.message"),
			},
		})(context, {
			token: token,
			password: password,
		});

		if (resetPassword.error) throw new LucidError(resetPassword.error);

		c.status(204);
		return c.body(null);
	},
);

export default resetPasswordController;
