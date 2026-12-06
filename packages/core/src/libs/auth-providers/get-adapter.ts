import { LucidError } from "../../utils/errors/index.js";
import { copy } from "../i18n/index.js";
import createOAuth2Adapter from "./adapters/oauth2/adapter.js";
import createOidcAdapter from "./adapters/oidc/adapter.js";
import type { AuthAdapter, AuthProvider } from "./types.js";

/** Gets the adapter for an auth provider. Throws a LucidError when its config doesn't match its type. */
export const getAuthProviderAdapter = (provider: AuthProvider): AuthAdapter => {
	if (provider.type !== provider.config.type) {
		throw new LucidError({
			type: "basic",
			status: 500,
			name: copy("server:core.auth.providers.invalid.config.name"),
			message: copy("server:core.auth.providers.invalid.config.message"),
		});
	}

	switch (provider.config.type) {
		case "oauth2":
			return createOAuth2Adapter(provider.config);
		case "oidc":
			return createOidcAdapter(provider.config);
		default:
			throw new LucidError({
				type: "basic",
				status: 500,
				name: copy("server:core.auth.providers.not.found.name"),
				message: copy("server:core.auth.providers.not.found.message"),
			});
	}
};

export default getAuthProviderAdapter;
