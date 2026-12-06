import constants from "../../../../constants/constants.js";
import logger from "../../../../libs/logger/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import { copy } from "../../../i18n/index.js";
import type { OidcAdapter, OidcAuthConfig } from "../../types.js";
import {
	buildAuthorizationUrl,
	exchangeAuthorizationCode,
	fetchProviderUserInfo,
	mapProviderUserInfo,
} from "../oauth2/helpers.js";
import { resolveEndpoints, verifyIdToken } from "./helpers.js";

/** Creates the adapter used by an OpenID Connect auth provider. */
const createOidcAdapter = (config: OidcAuthConfig): OidcAdapter => {
	return {
		config,
		getAuthUrl: async (_context, params) => {
			const scopes = config.scopes
				? [...new Set(["openid", ...config.scopes])]
				: ["openid", "profile", "email"];
			const authorizationUrl = await buildAuthorizationUrl(
				{ ...config, scopes },
				params,
				scopes,
			);
			if (authorizationUrl.error) {
				logger.error({
					error: authorizationUrl.error.cause ?? authorizationUrl.error,
					event: "oidc.authorization-url.failed",
					scope: constants.logScopes.authProvider,
					message: `Failed to generate OIDC auth URL for ${config.clientId}`,
				});

				throw new LucidError({
					type: "basic",
					status: authorizationUrl.error.status,
					name: copy("server:core.auth.oidc.failed.to.generate.auth.url.name"),
					message: copy(
						"server:core.auth.oidc.failed.to.generate.auth.url.message",
					),
				});
			}

			return authorizationUrl.data;
		},
		handleCallback: async (_context, params) => {
			if (!params.nonce) {
				throw new LucidError({
					type: "basic",
					status: 400,
					name: copy("server:core.auth.oidc.callback.failed.name"),
					message: copy("server:core.auth.oidc.callback.failed.message"),
				});
			}

			const endpoints = await resolveEndpoints(config);
			if (endpoints.error) {
				logger.error({
					error: endpoints.error.cause ?? endpoints.error,
					event: "oidc.discovery.failed",
					scope: constants.logScopes.authProvider,
					message: `OIDC discovery failed for ${config.clientId}`,
				});
				throw new LucidError({
					type: "basic",
					status: endpoints.error.status,
					name: copy("server:core.auth.oidc.callback.failed.name"),
					message: copy("server:core.auth.oidc.callback.failed.message"),
				});
			}

			const tokenResponse = await exchangeAuthorizationCode(
				{ ...config, tokenEndpoint: endpoints.data.tokenEndpoint },
				params,
			);
			if (tokenResponse.error) {
				throw new LucidError({
					type: "basic",
					status: tokenResponse.error.status,
					name: copy("server:core.auth.oidc.token.exchange.failed.name"),
					message: copy("server:core.auth.oidc.token.exchange.failed.message", {
						data: {
							message:
								typeof tokenResponse.error.cause === "string"
									? tokenResponse.error.cause
									: `HTTP ${tokenResponse.error.status}`,
						},
					}),
				});
			}

			if (!tokenResponse.data.id_token) {
				throw new LucidError({
					type: "basic",
					status: 502,
					name: copy("server:core.auth.oidc.id.token.missing.name"),
					message: copy("server:core.auth.oidc.id.token.missing.message"),
				});
			}

			const verified = await verifyIdToken(
				tokenResponse.data.id_token,
				config,
				endpoints.data,
				params.nonce,
			);
			if (verified.error) {
				logger.error({
					error: verified.error.cause ?? verified.error,
					event: "oidc.id-token.failed",
					scope: constants.logScopes.authProvider,
					message: `OIDC ID token validation failed for ${config.clientId}`,
				});
				throw new LucidError({
					type: "basic",
					status: verified.error.status,
					name: copy("server:core.auth.oidc.callback.failed.name"),
					message: copy("server:core.auth.oidc.callback.failed.message"),
				});
			}

			const claims = verified.data.claims;
			let rawUserInfo = claims;
			if (endpoints.data.userinfoEndpoint) {
				if (!tokenResponse.data.access_token) {
					throw new LucidError({
						type: "basic",
						status: 502,
						name: copy("server:core.auth.oidc.callback.failed.name"),
						message: copy("server:core.auth.oidc.callback.failed.message"),
					});
				}

				const userInfo = await fetchProviderUserInfo(
					endpoints.data.userinfoEndpoint,
					tokenResponse.data.access_token,
				);
				if (userInfo.error) {
					throw new LucidError({
						type: "basic",
						status: userInfo.error.status,
						name: copy("server:core.auth.oidc.user.info.fetch.failed.name"),
						message: copy(
							"server:core.auth.oidc.user.info.fetch.failed.message",
						),
					});
				}
				if (userInfo.data.sub !== claims.sub) {
					throw new LucidError({
						type: "basic",
						status: 401,
						name: copy("server:core.auth.oidc.callback.failed.name"),
						message: copy("server:core.auth.oidc.callback.failed.message"),
					});
				}
				rawUserInfo = userInfo.data;
			}

			const mapped = await mapProviderUserInfo(
				rawUserInfo,
				config.mappers?.userInfo,
			);
			if (mapped.error) throw new LucidError(mapped.error);

			return {
				userId: `${claims.iss}|${String(mapped.data.userId)}`,
				firstName: mapped.data.firstName,
				lastName: mapped.data.lastName,
			};
		},
	};
};

export default createOidcAdapter;
