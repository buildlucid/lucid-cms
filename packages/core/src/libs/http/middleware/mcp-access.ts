import { createMiddleware } from "hono/factory";
import type { LucidHonoContext } from "../../../types/hono.js";
import { LucidError } from "../../../utils/errors/index.js";
import { copy } from "../../i18n/index.js";
import { getAllowedCorsOrigins } from "./cors.js";

/** Keeps disabled MCP private and rejects untrusted browser origins. */
const mcpAccess = createMiddleware(async (c: LucidHonoContext, next) => {
	const config = c.get("config");
	if (!config.mcp.enabled) return c.notFound();

	const origin = c.req.header("Origin");
	if (origin && !getAllowedCorsOrigins(config).includes(origin)) {
		throw new LucidError({
			type: "forbidden",
			message: copy("server:core.mcp.origin.forbidden"),
		});
	}

	return next();
});

export default mcpAccess;
