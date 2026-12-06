import { verify } from "hono/jwt";
import constants from "../../constants/constants.js";
import { OAuthGrantsRepository } from "../../libs/repositories/index.js";
import { oauthAccessTokenClaimsSchema } from "../../schemas/oauth.js";
import type { LucidOAuthExternalAuth } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import { getOAuthSigningKey } from "./helpers/security.js";
import { getOAuthUrls, type OAuthResource } from "./helpers/urls.js";
import resolveGrantAuthority from "./resolve-grant-authority.js";

/** Verifies an OAuth access token and resolves its effective authority. */
const verifyAccessToken: ServiceFn<
	[{ accessToken: string; resource?: OAuthResource }],
	LucidOAuthExternalAuth & {
		/** When the connection's use was last recorded, which decides whether to record it again. */
		lastUsedAt: Date | string | null;
	}
> = async (context, input) => {
	let payload: Awaited<ReturnType<typeof verify>>;
	try {
		payload = await verify(
			input.accessToken,
			getOAuthSigningKey(context),
			constants.jwt.algorithm,
		);
	} catch {
		return {
			error: {
				type: "authorization",
				code: "invalid_token",
				status: 401,
			},
			data: undefined,
		};
	}

	const parsedClaims = oauthAccessTokenClaimsSchema.safeParse(payload);
	if (!parsedClaims.success) {
		return {
			error: {
				type: "authorization",
				code: "invalid_token",
				status: 401,
			},
			data: undefined,
		};
	}
	const claims = parsedClaims.data;
	const urls = getOAuthUrls(context);
	if (
		claims.iss !== urls.issuer ||
		claims.aud !== urls.resources[input.resource ?? "content"].resource
	) {
		return {
			error: {
				type: "authorization",
				code: "invalid_token",
				status: 401,
			},
			data: undefined,
		};
	}

	const Grants = new OAuthGrantsRepository(context.db);
	const grantRes = await Grants.selectSingleWithScopes({
		id: claims.grant_id,
		validation: {
			enabled: true,
			defaultError: {
				type: "authorization",
				code: "invalid_token",
				status: 401,
			},
		},
	});
	if (grantRes.error) return grantRes;

	const expectedSubject =
		grantRes.data.principal_type === "user"
			? `user:${grantRes.data.user_id}`
			: `system:${grantRes.data.id}`;
	if (
		claims.sub !== expectedSubject ||
		grantRes.data.client_id !== claims.client_id ||
		grantRes.data.principal_type !== claims.principal_type ||
		grantRes.data.user_id !== claims.user_id
	) {
		return {
			error: {
				type: "authorization",
				code: "invalid_token",
				status: 401,
			},
			data: undefined,
		};
	}

	const authority = await resolveGrantAuthority(context, grantRes.data);
	if (authority.error) return authority;

	return {
		error: undefined,
		data: { ...authority.data, lastUsedAt: grantRes.data.last_used_at },
	};
};

export default verifyAccessToken;
