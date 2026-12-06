import { createMiddleware } from "hono/factory";
import { authServices } from "../../../services/index.js";
import type { LucidHonoContext } from "../../../types/hono.js";
import { LucidError } from "../../../utils/errors/index.js";

/** Checks the CSRF token for cookie-authenticated requests. Use alongside admin authentication. */
const validateCsrf = () =>
	createMiddleware(async (c: LucidHonoContext, next) => {
		const verifyCsrfRes = authServices.csrf.verifyToken(c);
		if (verifyCsrfRes.error) throw new LucidError(verifyCsrfRes.error);

		return await next();
	});

export default validateCsrf;
