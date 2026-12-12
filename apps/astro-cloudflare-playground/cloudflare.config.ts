import { withLucid } from "@lucidcms/cloudflare/config";
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: withLucid({
		name: "lucidcms-astro-cloudflare-playground",
		compatibilityDate: "2026-12-08",
		observability: { enabled: true },
		env: {
			BUILDLUCID_CMS_DB: bindings.hyperdrive({
				id: "HYPERDRIVE_ID",
				dev: {
					connectionString:
						"postgres://postgres:postgres@localhost:5432/lucid_astro_cloudflare_playground",
				},
			}),
		},
	}),
});
