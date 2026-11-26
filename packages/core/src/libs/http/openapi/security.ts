import type { OpenAPIV3_1 } from "openapi-types";
import type { LucidRole } from "../../../types/config.js";

type SchemeName = "bearerAuth" | "apiKeyAuth";

/**
 * How content API routes accept credentials. Content deployments only accept integration API
 * keys, not OAuth access tokens.
 */
export const securitySchemes = (
	role: LucidRole,
): Record<SchemeName, OpenAPIV3_1.SecuritySchemeObject> => ({
	bearerAuth: {
		type: "http",
		scheme: "bearer",
		description:
			role === "content"
				? "An integration API key, sent as `Authorization: Bearer <key>` or `Authorization: ApiKey <key>`."
				: "An integration API key or an OAuth access token, sent as `Authorization: Bearer <token>`. Integration keys can also be sent as `Authorization: ApiKey <key>`.",
	},
	apiKeyAuth: {
		type: "apiKey",
		in: "header",
		name: "X-API-Key",
		description: "An integration API key.",
	},
});

/**
 * Security requirements for a route behind `externalAuthentication`. Optional routes also work
 * without a credential.
 */
const security = (props?: {
	optional?: boolean;
}): Array<Partial<Record<SchemeName, string[]>>> => [
	...(props?.optional ? [{}] : []),
	{ bearerAuth: [] },
	{ apiKeyAuth: [] },
];

export default security;
