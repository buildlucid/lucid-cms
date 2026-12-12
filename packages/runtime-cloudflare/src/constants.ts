import packageJson from "../package.json" with { type: "json" };
import type {
	CloudflareBindingsArtifact,
	CloudflareWorkerHandlerArtifact,
} from "./types.js";

export const ADAPTER_KEY = "cloudflare";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};
export const DEFAULT_KV_BINDING = "LUCID_KV";
export const DEFAULT_R2_BINDING = "LUCID_MEDIA_BUCKET";
export const DEFAULT_QUEUE_BINDING = "LUCID_QUEUE";
export const DEFAULT_IMAGES_BINDING = "LUCID_IMAGES";
export const DEFAULT_EMAIL_BINDING = "LUCID_EMAIL";
/** The agent runner the Cloudflare runtime supplies, which executes each run in a Durable Object. */
export const AGENT_RUNNER_KEY = "cloudflare-durable-object";
/** The Durable Object binding that executes agent runs, one object per run. */
export const AGENT_RUNS_BINDING = "LUCID_AGENT_RUNS";
/** The Worker entry's export name for the agent run Durable Object class. */
export const AGENT_RUNS_EXPORT = "LucidAgentRuns";
/** Latest Cloudflare compatibility date validated against this runtime. */
export const DEFAULT_COMPATIBILITY_DATE = "2026-12-08";
/** The compatibility date from which a request's signal aborts when its client disconnects. Earlier dates need `enable_request_signal`. */
export const REQUEST_SIGNAL_DEFAULT_DATE = "2026-11-17";

export default {
	WORKER_HANDLER_ARTIFACT_TYPE:
		"cloudflare:worker-handler" satisfies CloudflareWorkerHandlerArtifact["type"],
	BINDINGS_ARTIFACT_TYPE:
		"cloudflare:bindings" satisfies CloudflareBindingsArtifact["type"],
	/** The project's Worker config, which the Cloudflare Vite plugin, and a host's Cloudflare adapter, read. */
	CONFIG_FILE: "cloudflare.config.ts",
	ASSETS_BINDING: "ASSETS",
	/** The JSON binding that maps Lucid's queues to their routes. */
	QUEUE_ROUTES_BINDING: "LUCID_QUEUE_ROUTES",
	/** The route of Lucid's jobs queue. */
	JOBS_QUEUE_ROUTE: "jobs",
	JOB_SCHEDULER_CRON: "* * * * *",
	/** The Worker entry `withLucid` names, which the hosted plugins serve around the host's Worker, or a custom one in its `entry` query. */
	HOSTED_WORKER_ENTRY: "virtual:lucid/hosted-worker",
	/** Local Explorer path for browsing dev bindings. */
	LOCAL_EXPLORER_PATH: "/cdn-cgi/local/explorer",
	/** Local Explorer hosts in addition to `*.localhost`. */
	LOCALHOST_HOSTNAMES: new Set<string>(["localhost", "127.0.0.1", "[::1]"]),
	/** Public hostname suffix for Quick Tunnels. */
	QUICK_TUNNEL_DOMAIN: "trycloudflare.com",
} as const;
