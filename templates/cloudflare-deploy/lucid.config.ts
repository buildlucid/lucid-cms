import { cloudflare } from "@lucidcms/cloudflare";
import { cloudflareImages } from "@lucidcms/cloudflare-images";
import { cloudflareKv } from "@lucidcms/cloudflare-kv";
import { cloudflareR2 } from "@lucidcms/cloudflare-r2";
import { defineConfig } from "@lucidcms/core";
import { pages } from "@lucidcms/pages";
import { postgres } from "@lucidcms/postgres";
import z from "zod";
import PageCollection from "./src/collections/pages.js";

export const env = z.object({
	/** Hyperdrive binding declared in cloudflare.config.ts. */
	LUCID_DB: z.object({ connectionString: z.string() }),
	LUCID_SECRET: z.string().length(64),
	/** The CMS's public address, such as its workers.dev URL or custom domain. */
	LUCID_CMS_URL: z.url(),
});

export default defineConfig({
	env: env,
	runtime: cloudflare,
	db: postgres((env) => ({ url: env.LUCID_DB.connectionString })),
	config: (env) => ({
		url: env.LUCID_CMS_URL,
		secrets: env.LUCID_SECRET,
		collections: [PageCollection],
		plugins: [
			pages({
				collections: [
					{
						key: "page",
					},
				],
			}),
			cloudflareImages(),
			cloudflareKv(),
			cloudflareR2(),
		],
	}),
});
