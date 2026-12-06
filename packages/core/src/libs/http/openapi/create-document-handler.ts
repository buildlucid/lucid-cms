import type { Handler, Hono } from "hono";
import { generateSpecs } from "hono-openapi";
import packageJson from "../../../../package.json" with { type: "json" };
import type { ResolvedLucidConfig } from "../../../exports/types.js";
import type { LucidRole } from "../../../types/config.js";
import type { LucidHonoGeneric } from "../../../types/hono.js";
import { securitySchemes } from "./security.js";
import tidyDocument from "./tidy-document.js";

/** How to authenticate, by deployment role. Content deployments only serve the content API. */
const authentication: Record<LucidRole, string> = {
	primary: `**Admin endpoints** use the admin's session, as the admin itself does. Log in with \`POST /api/v1/auth/login\`, which sets httpOnly access and refresh token cookies, and refresh them with \`POST /api/v1/auth/token\`. Endpoints that change data also need a \`Lucid-CSRF-Token\` header with the token from \`GET /api/v1/auth/csrf\`.

**Content API endpoints** (\`/api/v1/content/...\`) take an integration API key or an OAuth access token instead, as \`Authorization: Bearer <token>\` or \`X-API-Key: <key>\`.`,
	content: `This deployment only serves the content API. Its endpoints take an integration API key, as \`Authorization: Bearer <key>\` or \`X-API-Key: <key>\`. OAuth access tokens only work on the main deployment.`,
};

const introduction = (role: LucidRole) => `The HTTP API behind Lucid CMS.

## Public and internal endpoints

The public API follows semantic versioning: the content API (\`/api/v1/content/...\`, including plugin routes under \`/api/v1/content/e/...\`), media files under \`/cdn/...\`, OAuth and MCP (\`/mcp\`). Every other endpoint is the admin's internal API, which can change in any release.

## Authentication

${authentication[role]}

## Responses

Successful responses put their result in \`data\`. Lists add \`pagination\`, and document reads can add \`refs\` with details of what they link to, such as media and users. Errors share one shape, with a \`status\`, a translated \`name\` and \`message\`, and a stable snake_case \`code\`, such as \`validation\`, \`invalid_token\`, \`insufficient_scope\`, \`rate_limit\`, \`document_not_found\` or \`media_not_found\`.`;

/** Generates and caches the OpenAPI document on the first request, after routes are registered. */
const createDocumentHandler = (
	app: Hono<LucidHonoGeneric>,
	config: ResolvedLucidConfig,
): Handler<LucidHonoGeneric> => {
	let document: ReturnType<typeof tidyDocument> | undefined;

	return async (c) => {
		document ??= tidyDocument(
			await generateSpecs(
				app,
				{
					documentation: {
						openapi: "3.1.0",
						info: {
							title: "Lucid CMS",
							description: introduction(config.role),
							version: packageJson.version,
						},
						servers: [{ url: config.url.replace("[::1]", "localhost") }],
						components: { securitySchemes: securitySchemes(config.role) },
					},
				},
				c,
			),
		);
		return c.json(document);
	};
};

export default createDocumentHandler;
