import { cloudflare } from "@lucidcms/cloudflare";
import { cloudflareEmail } from "@lucidcms/cloudflare-email";
import { cloudflareImages } from "@lucidcms/cloudflare-images";
import { cloudflareKv } from "@lucidcms/cloudflare-kv";
import { cloudflareQueues } from "@lucidcms/cloudflare-queues";
import { cloudflareR2 } from "@lucidcms/cloudflare-r2";
import { defineConfig } from "@lucidcms/core";
import { pages } from "@lucidcms/pages";
import { postgres } from "@lucidcms/postgres";
import z from "zod";
import PageCollection from "./src/collections/pages.js";

export const env = z.object({
	LUCID_DB: z.object({ connectionString: z.string() }),
	ENCRYPTION_SECRET: z.string(),
	COOKIE_SECRET: z.string(),
	REFRESH_TOKEN_SECRET: z.string(),
	ACCESS_TOKEN_SECRET: z.string(),
});

export default defineConfig({
	env: env,
	runtime: cloudflare,
	db: postgres((env) => ({ url: env.LUCID_DB.connectionString })),
	config: (env) => ({
		url: "http://localhost:6543",
		secrets: {
			encryption: env.ENCRYPTION_SECRET,
			signing: env.COOKIE_SECRET,
			refreshToken: env.REFRESH_TOKEN_SECRET,
			accessToken: env.ACCESS_TOKEN_SECRET,
		},
		collections: [PageCollection],
		plugins: [
			pages({
				collections: [
					{
						key: PageCollection.key,
					},
				],
			}),
			cloudflareEmail({ events: true }),
			cloudflareImages(),
			cloudflareKv(),
			cloudflareQueues(),
			cloudflareR2(),
		],
	}),
});
