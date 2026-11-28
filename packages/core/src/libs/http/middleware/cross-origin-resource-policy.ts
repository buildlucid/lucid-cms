import { createMiddleware } from "hono/factory";
import type { ResolvedLucidConfig } from "../../../types/config.js";

const HEADER = "Cross-Origin-Resource-Policy";

/**
 * Sets the default CORP header after the route has a chance to set its own.
 */
const crossOriginResourcePolicy = (
	configured: NonNullable<
		ResolvedLucidConfig["http"]["security"]["headers"]
	>["crossOriginResourcePolicy"],
) => {
	//* `true` asks for Hono's default
	const policy = configured === true ? "same-origin" : configured;

	return createMiddleware(async (c, next) => {
		await next();
		if (policy && !c.res.headers.has(HEADER)) c.header(HEADER, policy);
	});
};

export default crossOriginResourcePolicy;
