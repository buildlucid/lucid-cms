/** Runtime and service adapter keys maintained by Lucid. */
export const firstPartyRuntimeAdapterKeys = {
	runtime: ["node", "cloudflare"],
	database: ["sqlite", "postgres", "libsql"],
	mediaStorage: ["filesystem", "s3", "cloudflare-r2", "bunny-stream"],
	mediaDelivery: ["passthrough", "sharp", "cloudflare-images"],
	queue: ["inline", "worker-queues", "cloudflare-queues"],
	kv: ["passthrough", "sqlite-kv", "redis", "cloudflare-kv"],
	email: ["passthrough", "resend", "nodemailer", "cloudflare-email"],
	cdn: ["bunny-cdn"],
	captcha: ["cloudflare-turnstile", "google-recaptcha"],
} as const;

export type FirstPartyRuntimeAdapterKey<
	Category extends keyof typeof firstPartyRuntimeAdapterKeys,
> = (typeof firstPartyRuntimeAdapterKeys)[Category][number];
