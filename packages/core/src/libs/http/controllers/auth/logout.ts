import { createFactory } from "hono/factory";
import { authServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import authenticate from "../../middleware/authenticate.js";
import validateCsrf from "../../middleware/validate-csrf.js";
import openApi from "../../openapi/index.js";

const factory = createFactory();

const logoutController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Logs out a user by clearing the refresh token and access token, it also clears the CSRF token.",
		tags: ["auth"],
		summary: "Logout",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			headers: {
				csrf: true,
			},
		}),
	})),
	validateCsrf(),
	authenticate(),
	async (c) => {
		const [clearRefreshRes, clearAccessRes, clearCsrfRes] = await Promise.all([
			authServices.refreshToken.clearToken(c),
			authServices.accessToken.clearToken(c),
			authServices.csrf.clearToken(c),
		]);

		if (clearRefreshRes.error) throw new LucidError(clearRefreshRes.error);
		if (clearAccessRes.error) throw new LucidError(clearAccessRes.error);
		if (clearCsrfRes.error) throw new LucidError(clearCsrfRes.error);

		c.status(204);
		return c.body(null);
	},
);

export default logoutController;
