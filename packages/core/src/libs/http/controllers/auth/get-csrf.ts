import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/auth.js";
import { authServices } from "../../../../services/index.js";
import type { LucidHonoContext } from "../../../../types/hono.js";
import { LucidError } from "../../../../utils/errors/index.js";
import rateLimiter from "../../middleware/rate-limiter.js";
import openApi from "../../openapi/index.js";
import formatApiResponse from "../../utils/build-response.js";

const factory = createFactory();

const csrfController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"This endpoint returns a CSRF token in the response body as well as setting a _csrf httpOnly cookie. Some endpoints require this value to be passed via a Lucid-CSRF-Token header.",
		tags: ["auth"],
		summary: "CSRF Token",
		responses: openApi.responses({
			dataSchema: controllerSchemas.getCsrf.response,
		}),
	})),
	rateLimiter({
		mode: "ip",
		limit: constants.rateLimit.scopes.standard.limit,
		scope: constants.rateLimit.scopes.standard.scopeKey,
		windowMs: 60_000,
	}),
	async (c: LucidHonoContext) => {
		const tokenRes = await authServices.csrf.generateToken(c);
		if (tokenRes.error) throw new LucidError(tokenRes.error);

		c.status(200);
		return c.json(
			formatApiResponse(c, {
				data: {
					_csrf: tokenRes.data,
				},
			}),
		);
	},
);

export default csrfController;
