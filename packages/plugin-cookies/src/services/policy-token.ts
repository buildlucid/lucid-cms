import { createHmac, timingSafeEqual } from "node:crypto";
import type { ToolkitContext } from "@lucidcms/core/types";
import { cookiePolicySchema } from "../schema/settings.js";
import type { CookiePolicy } from "../types.js";

const sign = (context: ToolkitContext, payload: string) =>
	createHmac("sha256", context.config.secrets.encryption)
		.update("lucid-cookies:policy:v1\0")
		.update(payload)
		.digest("base64url");

/** Signs the policy a page shows, so a cached page can record it even after editors change the settings. */
export const signPolicy = (context: ToolkitContext, policy: CookiePolicy) => {
	const payload = Buffer.from(JSON.stringify(policy)).toString("base64url");
	return `${payload}.${sign(context, payload)}`;
};

/** Reads a policy back from its token. Null when the token was changed or isn't one. */
export const readPolicy = (
	context: ToolkitContext,
	token: string,
): CookiePolicy | null => {
	const [payload, signature] = token.split(".");
	if (!payload || !signature) return null;

	const expected = Buffer.from(sign(context, payload));
	const actual = Buffer.from(signature);
	if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
		return null;
	}

	try {
		const policy = cookiePolicySchema.safeParse(
			JSON.parse(Buffer.from(payload, "base64url").toString("utf8")),
		);
		return policy.success ? policy.data : null;
	} catch {
		return null;
	}
};
