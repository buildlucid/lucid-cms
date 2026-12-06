// @ts-check
import cloudflare from "@astrojs/cloudflare";
import lucidCms from "@lucidcms/astro";
import { defineConfig } from "astro/config";

export default defineConfig({
	output: "server",
	session: false,
	adapter: cloudflare({
		imageService: "passthrough",
	}),
	integrations: [lucidCms()],
});
