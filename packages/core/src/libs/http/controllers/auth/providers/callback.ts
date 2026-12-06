import { deleteCookie, getCookie } from "hono/cookie";
import { createFactory } from "hono/factory";
import constants from "../../../../../constants/constants.js";
import { AuthStatesRepository } from "../../../../../libs/repositories/index.js";
import { controllerSchemas } from "../../../../../schemas/auth.js";
import bypassesTwoFactor from "../../../../../services/auth/providers/helpers/bypasses-two-factor.js";
import {
	authProviderFlowMatches,
	getAuthProviderFlowCookieName,
	getAuthProviderFlowCookieOptions,
} from "../../../../../services/auth/providers/helpers/flow-security.js";
import {
	authServices,
	userLoginServices,
} from "../../../../../services/index.js";
import urlAddPath from "../../../../../utils/helpers/url-add-path.js";
import serviceWrapper from "../../../../../utils/services/service-wrapper.js";
import { copy } from "../../../../i18n/index.js";
import rateLimiter from "../../../middleware/rate-limiter.js";
import validate from "../../../middleware/validate.js";
import openApi from "../../../openapi/index.js";
import buildErrorUrl from "../../../utils/build-error-url.js";
import createServiceContext from "../../../utils/create-service-context.js";
import getClientAddress from "../../../utils/get-client-address.js";
import getRequestBaseUrl from "../../../utils/get-request-base-url.js";

const factory = createFactory();

const providerCallbackController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description:
			"Where the auth provider sends the user back to. It finishes logging in or linking the account, then redirects to the admin.",
		tags: ["auth"],
		summary: "Provider Authentication Callback",
		responses: openApi.responses(),
		parameters: openApi.parameters({
			params: controllerSchemas.providerCallback.params,
			query: controllerSchemas.providerCallback.query.string,
		}),
	})),
	rateLimiter({
		mode: "ip",
		limit: constants.rateLimit.scopes.sensitive.limit,
		scope: constants.rateLimit.scopes.sensitive.scopeKey,
		windowMs: 60_000,
	}),
	validate("param", controllerSchemas.providerCallback.params),
	validate("query", controllerSchemas.providerCallback.query.string),
	async (c) => {
		const { providerKey } = c.req.valid("param");
		const query = c.req.valid("query");
		const { state } = query;
		const context = createServiceContext(c);
		c.header("Cache-Control", "private, no-store");
		c.header("Pragma", "no-cache");
		c.header("Referrer-Policy", "no-referrer");

		const flowCookieName = getAuthProviderFlowCookieName(context, state);
		const browserState = getCookie(c, flowCookieName);
		const flowCookieOptions = getAuthProviderFlowCookieOptions(c.req.url);
		deleteCookie(c, flowCookieName, {
			path: flowCookieOptions.path,
		});

		if (!authProviderFlowMatches(browserState, state)) {
			const baseRedirectUrl = urlAddPath(
				getRequestBaseUrl(c),
				constants.authState.defaultErrorRedirectPath,
			);
			return c.redirect(
				buildErrorUrl(
					baseRedirectUrl,
					{
						type: "authorization",
						status: 400,
						name: copy("server:core.routes.callback.auth.error.name"),
						message: copy("server:core.invalid.or.expired.state.message"),
					},
					context.translate,
				),
			);
		}

		const AuthStates = new AuthStatesRepository(context.db);

		const errorRedirectUrlRes = await serviceWrapper(
			authServices.providers.errorRedirectUrl,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.callback.auth.error.name"),
					message: copy("server:core.routes.callback.auth.error.message"),
				},
			},
		)(context, {
			providerKey,
			state,
		});
		if (errorRedirectUrlRes.error) {
			const baseRedirectUrl = urlAddPath(
				getRequestBaseUrl(c),
				constants.authState.defaultRedirectPath,
			);
			await AuthStates.scrubInvitationToken({ state, providerKey });
			return c.redirect(
				buildErrorUrl(
					baseRedirectUrl,
					errorRedirectUrlRes.error,
					context.translate,
				),
			);
		}

		const authStateRes = await serviceWrapper(
			authServices.providers.consumeState,
			{
				transaction: false,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.callback.auth.error.name"),
					message: copy("server:core.routes.callback.auth.error.message"),
				},
			},
		)(context, { providerKey, state });
		if (authStateRes.error) {
			await AuthStates.scrubInvitationToken({ state, providerKey });
			return c.redirect(
				buildErrorUrl(
					errorRedirectUrlRes.data.redirectUrl,
					authStateRes.error,
					context.translate,
				),
			);
		}

		if ("error" in query) {
			await AuthStates.scrubInvitationToken({ state, providerKey });
			return c.redirect(
				buildErrorUrl(
					errorRedirectUrlRes.data.redirectUrl,
					{
						type: "authorization",
						status: query.error === "access_denied" ? 403 : 400,
						name: copy("server:core.routes.callback.auth.error.name"),
						message: copy("server:core.routes.callback.auth.error.message"),
					},
					context.translate,
				),
			);
		}

		const callbackAuthRes = await serviceWrapper(
			authServices.providers.callback,
			{
				transaction: true,
				defaultError: {
					type: "basic",
					name: copy("server:core.routes.callback.auth.error.name"),
					message: copy("server:core.routes.callback.auth.error.message"),
				},
			},
		)(context, {
			providerKey,
			code: query.code,
			authState: authStateRes.data,
		});
		if (callbackAuthRes.error) {
			await AuthStates.scrubInvitationToken({ state, providerKey });
			return c.redirect(
				buildErrorUrl(
					errorRedirectUrlRes.data.redirectUrl,
					callbackAuthRes.error,
					context.translate,
				),
			);
		}

		if (callbackAuthRes.data.grantAuthentication) {
			if (!bypassesTwoFactor(context.config, providerKey)) {
				const challengeRes = await authServices.twoFactor.startChallenge(c, {
					userId: callbackAuthRes.data.userId,
					authMethod: providerKey,
				});
				if (challengeRes.error) {
					await AuthStates.scrubInvitationToken({ state, providerKey });
					return c.redirect(
						buildErrorUrl(
							errorRedirectUrlRes.data.redirectUrl,
							challengeRes.error,
							context.translate,
						),
					);
				}

				//* Defer the session and final redirect until the two-factor step completes.
				if (challengeRes.data) {
					const redirect = new URL(callbackAuthRes.data.redirectUrl);
					const twoFactorUrl = new URL(
						constants.authState.twoFactorPath,
						redirect,
					);
					twoFactorUrl.searchParams.set(
						"redirect",
						`${redirect.pathname}${redirect.search}${redirect.hash}`,
					);

					await AuthStates.scrubInvitationToken({ state, providerKey });
					return c.redirect(twoFactorUrl.toString());
				}
			}

			const [refreshRes, accessRes] = await Promise.all([
				authServices.refreshToken.generateToken(
					c,
					callbackAuthRes.data.userId,
					{
						provider: providerKey,
					},
				),
				authServices.accessToken.generateToken(c, callbackAuthRes.data.userId),
			]);
			if (refreshRes.error) {
				await AuthStates.scrubInvitationToken({ state, providerKey });
				return c.redirect(
					buildErrorUrl(
						errorRedirectUrlRes.data.redirectUrl,
						refreshRes.error,
						context.translate,
					),
				);
			}
			if (accessRes.error) {
				await AuthStates.scrubInvitationToken({ state, providerKey });
				return c.redirect(
					buildErrorUrl(
						errorRedirectUrlRes.data.redirectUrl,
						accessRes.error,
						context.translate,
					),
				);
			}

			const userAgent = c.req.header("user-agent") || null;

			const userLoginTrackRes = await serviceWrapper(
				userLoginServices.createSingle,
				{
					transaction: false,
					defaultError: {
						type: "basic",
						name: copy("server:core.routes.login.error.name"),
						message: copy("server:core.routes.login.error.message"),
					},
				},
			)(context, {
				userId: callbackAuthRes.data.userId,
				tokenId: refreshRes.data.tokenId,
				authMethod: providerKey,
				ipAddress: getClientAddress(c),
				userAgent: userAgent,
			});
			if (userLoginTrackRes.error) {
				await AuthStates.scrubInvitationToken({ state, providerKey });
				return c.redirect(
					buildErrorUrl(
						errorRedirectUrlRes.data.redirectUrl,
						userLoginTrackRes.error,
						context.translate,
					),
				);
			}
		}

		await AuthStates.scrubInvitationToken({ state, providerKey });
		return c.redirect(callbackAuthRes.data.redirectUrl);
	},
);

export default providerCallbackController;
