import { createMiddleware } from "hono/factory";
import constants from "../../../constants/constants.js";
import type { ExternalPrincipalType } from "../../../libs/permission/external-scopes.js";
import { integrationServices, oauthServices } from "../../../services/index.js";
import {
	getOAuthUrls,
	type OAuthResource,
} from "../../../services/oauth/helpers/urls.js";
import type {
	LucidExternalAuth,
	LucidHonoContext,
} from "../../../types/hono.js";
import { LucidError } from "../../../utils/errors/index.js";
import { createWritePause } from "../../../utils/helpers/index.js";
import { integrationApiKeyPrefix } from "../../../utils/integrations/encode-api-key.js";
import serviceWrapper from "../../../utils/services/service-wrapper.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import { copy } from "../../i18n/index.js";
import { ExternalScopes } from "../../permission/external-scopes.js";
import createServiceContext from "../utils/create-service-context.js";
import getClientAddress from "../utils/get-client-address.js";

/** How long a credential's recorded use stands before a request records it again. */
const LAST_USED_INTERVAL_MS = 60_000;

const lastUsedWrites = createWritePause({
	action: "record when a credential was last used",
	scope: constants.logScopes.http,
});

/** Adds the OAuth challenge to unauthorized responses, except on content deployments. */
const setOAuthBearerChallenge = (
	c: LucidHonoContext,
	context: ServiceContext,
	error?: "invalid_token",
	resource: OAuthResource = "content",
) => {
	if (context.config.role === "content") return;
	c.header(
		"WWW-Authenticate",
		[
			`Bearer resource_metadata="${getOAuthUrls(context).resources[resource].metadata}"`,
			error ? `error="${error}"` : undefined,
			resource === "mcp" ? `scope="${ExternalScopes.McpAccess}"` : undefined,
		]
			.filter(Boolean)
			.join(", "),
	);
};

type ExternalAuthenticationOptions = (
	| {
			optional?: false;
			principalType?: ExternalPrincipalType;
	  }
	| {
			optional: true;
			principalType?: never;
	  }
) & { resource?: OAuthResource };

/**
 * Authenticates integration API keys or OAuth tokens and exposes principal and scopes. Optional
 * routes allow missing credentials but reject invalid ones.
 */
const externalAuthentication = (options?: ExternalAuthenticationOptions) =>
	createMiddleware(async (c: LucidHonoContext, next) => {
		const authorization = c.req.header("Authorization");
		const apiKeyHeader = c.req.header("X-API-Key");
		if (!authorization && !apiKeyHeader && options?.optional === true) {
			return await next();
		}

		const userAgent = c.req.header("user-agent") || null;

		const context = createServiceContext(c);
		const resource = options?.resource ?? "content";

		if ((!authorization && !apiKeyHeader) || (authorization && apiKeyHeader)) {
			setOAuthBearerChallenge(c, context, undefined, resource);
			throw new LucidError({
				type: "authorization",
				code: "authorization",
				message: copy("server:core.integrations.api.key.missing"),
				status: 401,
			});
		}

		let integrationCredential: string | undefined;
		let oauthCredential: string | undefined;

		if (apiKeyHeader) {
			integrationCredential = apiKeyHeader.trim();
		} else {
			const parts = authorization?.trim().split(/\s+/) ?? [];
			const [scheme, credential] = parts;
			if (parts.length !== 2 || !scheme || !credential) {
				setOAuthBearerChallenge(c, context, undefined, resource);
				throw new LucidError({
					type: "authorization",
					code: "invalid_token",
					message: copy("server:core.integrations.api.key.invalid"),
					status: 401,
				});
			}

			if (scheme.toLowerCase() === "apikey") {
				integrationCredential = credential;
			} else if (scheme.toLowerCase() === "bearer") {
				if (credential.startsWith(integrationApiKeyPrefix)) {
					integrationCredential = credential;
				} else {
					oauthCredential = credential;
				}
			}
		}

		if (oauthCredential && context.config.role === "content") {
			throw new LucidError({
				type: "authorization",
				code: "invalid_token",
				message: copy("server:core.integrations.oauth.content.role"),
				status: 401,
			});
		}

		let externalAuth: LucidExternalAuth;
		let lastUsedAt: Date | string | null;
		if (integrationCredential) {
			const verifyApiKey = await serviceWrapper(
				integrationServices.verifyApiKey,
				{
					transaction: false,
					defaultError: {
						type: "authorization",
						message: copy("server:core.integrations.error"),
						status: 401,
					},
				},
			)(context, {
				apiKey: integrationCredential,
			});
			if (verifyApiKey.error) {
				throw new LucidError({
					type: "authorization",
					code: "invalid_token",
					message: copy("server:core.integrations.api.key.invalid"),
					status: 401,
				});
			}
			({ lastUsedAt, ...externalAuth } = verifyApiKey.data);
		} else if (oauthCredential) {
			const verifyAccessToken = await serviceWrapper(
				oauthServices.verifyAccessToken,
				{
					transaction: false,
					defaultError: {
						type: "authorization",
						code: "invalid_token",
						status: 401,
					},
				},
			)(context, { accessToken: oauthCredential, resource });
			if (verifyAccessToken.error) {
				setOAuthBearerChallenge(c, context, "invalid_token", resource);
				throw new LucidError(verifyAccessToken.error);
			}
			({ lastUsedAt, ...externalAuth } = verifyAccessToken.data);
		} else {
			setOAuthBearerChallenge(c, context, undefined, resource);
			throw new LucidError({
				type: "authorization",
				code: "invalid_token",
				message: copy("server:core.integrations.api.key.invalid"),
				status: 401,
			});
		}

		if (options?.principalType !== undefined) {
			if (externalAuth.principal.type !== options.principalType) {
				throw new LucidError({
					type: "forbidden",
					message: copy("server:core.integrations.principal.required.message", {
						data: {
							principalType: options.principalType,
						},
					}),
					status: 403,
				});
			}
			if (externalAuth.principal.type === "user") {
				c.set("externalUserId", externalAuth.principal.userId);
			}
		}
		c.set("externalAuth", externalAuth);
		const response = await next();

		//* busy credentials record their use once a minute, not on every request
		const recordUse =
			lastUsedAt === null ||
			Date.now() - new Date(lastUsedAt).getTime() >= LAST_USED_INTERVAL_MS;
		if (recordUse && !lastUsedWrites.isPaused()) {
			const lastUsed =
				externalAuth.credential.type === "api-key"
					? integrationServices.updateLastUsed(context, {
							id: externalAuth.credential.integrationId,
							ipAddress: getClientAddress(c),
							userAgent,
						})
					: oauthServices.updateLastUsed(context, {
							id: externalAuth.credential.grantId,
							ipAddress: getClientAddress(c),
							userAgent,
						});
			const recorded = lastUsed.then(
				(result) => {
					if (result.error) lastUsedWrites.pause();
				},
				() => lastUsedWrites.pause(),
			);
			//* Workers stop work left running after the response unless told to wait for it
			c.get("ctx")?.waitUntil(recorded);
		}

		return response;
	});

export default externalAuthentication;
