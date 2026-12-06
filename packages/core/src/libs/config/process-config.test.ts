import { expect, test, vi } from "vitest";
import z from "zod";
import { defaultPasswordSchema } from "../../constants/default-config.js";
import { agentTickJob } from "../../services/agent/jobs/tick.js";
import type { LucidConfig } from "../../types/config.js";
import defineCollection from "../collection/define-collection.js";
import field from "../collection/definitions/fields/field.js";
import type DatabaseAdapter from "../db/adapter-base.js";
import { defineTable } from "../db/client/table/definition.js";
import defineHookEvents from "../hooks/define-hook-events.js";
import defineHook from "../hooks/define-hook.js";
import type { EffectHookEvent } from "../hooks/types.js";
import defineContentApiRoute from "../http/define-content-api-route.js";
import defineJob from "../jobs/define-job.js";
import { getJobDefinitionRuntime, getJobRegistry } from "../jobs/registry.js";
import defineNotification from "../notifications/define-notification.js";
import { ExternalScopes } from "../permission/external-scopes.js";
import type { Permission } from "../permission/types.js";
import defineToolkit from "../toolkit/define-toolkit.js";
import coreJobDefinitions from "./core-job-definitions.js";
import processConfig from "./process-config.js";

const createAdapter = (adapter: string) =>
	({
		adapter,
		connect: vi.fn(),
		inferSchema: vi.fn(),
		dropAllTables: vi.fn(),
	}) as unknown as DatabaseAdapter;

const config: LucidConfig = {
	url: "http://localhost:6543",
	secrets: "a".repeat(64),
	collections: [],
	plugins: [],
};

declare module "../hooks/types.js" {
	interface PluginHookEvents {
		configTest: {
			afterSync: EffectHookEvent<Record<string, never>, { ids: number[] }>;
		};
	}
}

test("processes each config independently", async () => {
	const requestAdapter = createAdapter("request");
	const runtimeAdapter = createAdapter("runtime");

	await processConfig(config, {
		resolvedDb: requestAdapter,
		skipValidation: true,
	});
	const cached = await processConfig(config, {
		resolvedDb: runtimeAdapter,
		skipValidation: true,
	});

	expect(cached.db).toBe(runtimeAdapter);
	expect(cached.tables).toEqual([]);
	expect(cached.telemetry).toBe(true);
});

test("only a build resolves a config without secrets", async () => {
	const { secrets: _, ...withoutSecrets } = config;

	//* Host startup must require secrets even when schema validation is skipped.
	await expect(
		processConfig(withoutSecrets, {
			resolvedDb: createAdapter("runtime"),
			skipValidation: true,
		}),
	).rejects.toThrow("Set `secrets` to a 64-character root secret");
	const built = await processConfig(withoutSecrets, {
		resolvedDb: createAdapter("build"),
		mode: "build",
		skipValidation: true,
	});
	expect(Object.values(built.secrets)).toHaveLength(4);
});

test("applies plugin transforms during fresh config processing", async () => {
	const init = vi.fn(async () => ({
		data: undefined,
		error: undefined,
	}));
	const pluginTable = defineTable<{ value: string }>("plugin_config", {
		columns: {
			value: {
				schema: z.string(),
				type: "text",
			},
		},
	});
	const processed = await processConfig(
		{
			...config,
			plugins: [
				{
					key: "test-plugin",
					hooks: { init },
					configure: (draft) => {
						draft.tables.push(pluginTable);
						draft.brand = {
							...draft.brand,
							name: "Configured by plugin",
						};
					},
				},
			],
		},
		{
			resolvedDb: createAdapter("request"),
			skipValidation: true,
		},
	);

	expect(init).toHaveBeenCalledOnce();
	expect(processed.tables).toEqual([pluginTable]);
	expect(processed.brand.name).toBe("Configured by plugin");
});

test("rejects toolkit services that conflict with core services", async () => {
	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				plugins: [
					{
						key: "documents-plugin",
						toolkit: defineToolkit({
							key: "documents",
							create: () => ({}),
						}),
						configure: () => undefined,
					},
				],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow(
		'Toolkit service key "documents" from plugin "documents-plugin" is reserved by Lucid.',
	);
});

test("rejects duplicate plugin toolkit service keys", async () => {
	const toolkit = defineToolkit({
		key: "search",
		create: () => ({}),
	});

	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				plugins: [
					{
						key: "first-search-plugin",
						toolkit,
						configure: () => undefined,
					},
					{
						key: "second-search-plugin",
						toolkit,
						configure: () => undefined,
					},
				],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow(
		'Toolkit service key "search" is registered by more than one plugin.',
	);
});

test("rejects static content-route scopes that cannot be granted", async () => {
	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				http: {
					routes: [
						defineContentApiRoute({
							method: "get",
							path: "/missing-collection",
							access: {
								type: "scoped",
								scopes: [ExternalScopes.DocumentRead("missing")],
							},
							handler: ({ hono }) => hono.text("unreachable"),
						}),
					],
				},
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow(
		'Content route "GET /missing-collection" uses unavailable scopes: documents:missing:read.',
	);
});

test("leaves out optional hooks whose event no configured plugin registers", async () => {
	const hookEvents = defineHookEvents({
		key: "configTest",
		events: { afterSync: "effect" },
	});
	const hook = defineHook({
		service: "configTest",
		event: "afterSync",
		optional: true,
		handler: async () => {},
	});
	const options = {
		resolvedDb: createAdapter("request"),
		skipValidation: true,
	};

	const missing = await processConfig({ ...config, hooks: [hook] }, options);
	const configured = await processConfig(
		{
			...config,
			hooks: [hook],
			plugins: [{ key: "sync-plugin", hookEvents }],
		},
		options,
	);

	//* config merging copies hooks, so compare them by value
	expect(missing.hooks).not.toContainEqual(hook);
	expect(configured.hooks).toContainEqual(hook);
	await expect(
		processConfig(
			{
				...config,
				secrets: "a".repeat(64),
				hooks: [{ ...hook, optional: false }],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow(
		'Hook event "configTest.afterSync" isn\'t registered by Lucid or a configured plugin.',
	);
});

test("preserves job definitions from the array shorthand while merging config", async () => {
	const job = defineJob({
		key: "test:config-job",
		version: 1,
		input: z.object({ value: z.string() }),
		handler: async () => {},
	});
	const pluginJob = defineJob({
		key: "test:plugin-job",
		version: 1,
		input: z.object({ value: z.string() }),
		handler: async () => {},
	});
	const processed = await processConfig(
		{
			...config,
			jobs: [job],
			plugins: [
				{
					key: "job-plugin",
					configure: (draft) => {
						draft.jobs.push(pluginJob);
					},
				},
			],
		},
		{
			resolvedDb: createAdapter("request"),
			skipValidation: true,
		},
	);

	const storedConfigJob = processed.jobs.find(
		(definition) => definition.key === job.key,
	);
	const storedPluginJob = processed.jobs.find(
		(definition) => definition.key === pluginJob.key,
	);
	expect(
		[...getJobRegistry(processed).values()].map((definition) => definition.key),
	).toEqual(
		//* the test config has agents, so their tick is registered too
		[...coreJobDefinitions, agentTickJob, job, pluginJob].map(
			(definition) => definition.key,
		),
	);
	expect(storedConfigJob).toMatchObject({
		type: "job-definition",
		key: "test:config-job",
		version: 1,
	});
	expect(
		storedConfigJob && getJobDefinitionRuntime(storedConfigJob),
	).toBeDefined();
	expect(
		storedPluginJob && getJobDefinitionRuntime(storedPluginJob),
	).toBeDefined();
});

test("rejects duplicate job definitions after plugin config is merged", async () => {
	const job = defineJob({
		key: "test:duplicate-job",
		version: 1,
		input: z.object({}),
		handler: async () => {},
	});

	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				jobs: [job, job],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow(
		'Job definition "test:duplicate-job@1" is registered more than once.',
	);
});

test("rejects notification audiences with an unknown permission", async () => {
	const notification = defineNotification({
		key: "test:unknown-permission",
		category: { key: "test", label: "Test" },
		label: "Unknown permission",
		audience: { permission: "test:missing" as Permission },
		data: z.object({}),
		render: () => ({ title: "Unknown permission" }),
	});

	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				notifications: [notification],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow(
		'Notification "test:unknown-permission" sends to the unknown permission "test:missing".',
	);
});

test("rejects schedule input that does not match its job schema", async () => {
	const job = defineJob({
		key: "test:invalid-schedule-input",
		version: 1,
		input: z.object({ count: z.number() }),
		schedules: [
			{
				key: "nightly",
				cron: "0 0 * * *",
				input: { count: "invalid" } as unknown as { count: number },
			},
		],
		handler: async () => {},
	});

	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				jobs: [job],
			},
			{
				resolvedDb: createAdapter("request"),
			},
		),
	).rejects.toThrow(
		'Schedule "test:invalid-schedule-input/nightly" has invalid job input.',
	);
});

test("rejects schedules that do not use minute precision", async () => {
	const job = defineJob({
		key: "test:invalid-schedule",
		version: 1,
		input: z.object({}),
		schedules: [{ key: "seconds", cron: "* * * * * *", input: {} }],
		handler: async () => {},
	});

	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				jobs: [job],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow("five-field cron expression with minute precision");
});

test("rejects schedules with an invalid timezone", async () => {
	const job = defineJob({
		key: "test:invalid-timezone",
		version: 1,
		input: z.object({}),
		schedules: [
			{
				key: "nightly",
				cron: "0 0 * * *",
				timezone: "Not/AZone",
				input: {},
			},
		],
		handler: async () => {},
	});

	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				jobs: [job],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow("invalid cron expression or timezone");
});

test("plugin default arrays combine with each other, and project values replace them", async () => {
	const plugins = [
		{
			key: "first",
			defaults: {
				brand: { name: "First" },
				build: { clientTypes: ["first.d.ts"] },
			},
		},
		{
			key: "second",
			defaults: {
				brand: { name: "Second" },
				build: { clientTypes: ["second.d.ts"] },
			},
		},
	];
	const process = (project: Partial<LucidConfig>) =>
		processConfig(
			{ ...config, ...project, plugins },
			{ resolvedDb: createAdapter("test"), skipValidation: true },
		);

	const fromPlugins = await process({});
	expect(fromPlugins.brand.name).toBe("Second");
	expect(fromPlugins.build.clientTypes).toEqual(["first.d.ts", "second.d.ts"]);

	const fromProject = await process({
		brand: { name: "Project" },
		build: { clientTypes: [] },
	});
	expect(fromProject.brand.name).toBe("Project");
	expect(fromProject.build.clientTypes).toEqual([]);
});

test("site URLs must be http(s) URLs or root paths", async () => {
	const processSite = (url: string) =>
		processConfig(
			{ ...config, url: "http://localhost:6543", siteUrl: url },
			{ resolvedDb: createAdapter("test"), skipValidation: true },
		);

	await expect(processSite("/")).resolves.toMatchObject({
		siteUrl: "/",
	});
	await expect(processSite("https://example.com")).resolves.toBeDefined();
	await expect(processSite("//elsewhere.example")).rejects.toThrow();
	await expect(processSite("javascript:alert(1)")).rejects.toThrow();

	const processSiteUrls = (siteUrl: Record<string, string>) =>
		processConfig(
			{ ...config, url: "http://localhost:6543", siteUrl },
			{ resolvedDb: createAdapter("test"), skipValidation: true },
		);
	await expect(
		processSiteUrls({ en: "/", fr: "https://example.fr" }),
	).resolves.toMatchObject({ siteUrl: { en: "/", fr: "https://example.fr" } });
	await expect(
		processSiteUrls({ en: "//elsewhere.example" }),
	).rejects.toThrow();
});

test("project configure has the final choice after ordered plugin transforms", async () => {
	const processed = await processConfig(
		{
			...config,
			plugins: [
				{
					key: "first",
					configure: (draft) => {
						draft.brand.name = "First";
					},
				},
				{
					key: "second",
					configure: (draft) => {
						expect(draft.brand.name).toBe("First");
						draft.brand.name = "Second";
					},
				},
			],
		},
		{
			resolvedDb: createAdapter("test"),
			skipValidation: true,
			configure: (draft) => {
				expect(draft.brand.name).toBe("Second");
				draft.brand.name = "Project";
			},
		},
	);
	expect(processed.brand.name).toBe("Project");
});

test("exclusive plugin providers report both conflicting plugin keys", async () => {
	const { default: passthrough } =
		await import("../kv/adapters/passthrough.js");
	await expect(
		processConfig(
			{
				...config,
				plugins: [
					{
						key: "first-cache",
						defaults: { kv: { adapter: passthrough() } },
					},
					{
						key: "second-cache",
						defaults: { kv: { adapter: passthrough() } },
					},
				],
			},
			{ resolvedDb: createAdapter("test"), skipValidation: true },
		),
	).rejects.toThrow(
		'Plugins "first-cache" and "second-cache" both provide kv.adapter',
	);
});

test("each resolution owns collection mutations made by plugins", async () => {
	const collection = defineCollection({
		key: "pages",
		mode: "multiple",
		details: { labels: { singular: "Page", plural: "Pages" } },
	});
	const authored: LucidConfig = {
		...config,
		collections: [collection],
		plugins: [
			{
				key: "fields",
				configure: (draft) => {
					draft.collections[0].insertFields([field.text("pluginTitle")]);
				},
			},
		],
	};
	const first = await processConfig(authored, {
		resolvedDb: createAdapter("test"),
		skipValidation: true,
	});
	const second = await processConfig(authored, {
		resolvedDb: createAdapter("test"),
		skipValidation: true,
	});
	expect(collection.fields.size).toBe(0);
	expect(first.collections[0]?.fields.size).toBe(1);
	expect(second.collections[0]?.fieldTree).toEqual(
		first.collections[0]?.fieldTree,
	);
	first.collections[0].insertFields([field.text("requestOnly")]);
	expect(second.collections[0]?.fields.has("requestOnly")).toBe(false);
});

test("unknown Lucid config keys report their section", async () => {
	const invalid = { ...config, email: { resendWindowDay: 3 } };
	await expect(
		processConfig(invalid, {
			resolvedDb: createAdapter("test"),
			skipValidation: true,
		}),
	).rejects.toMatchObject({
		issues: expect.arrayContaining([
			expect.objectContaining({
				code: "unrecognized_keys",
				path: ["email"],
				keys: ["resendWindowDay"],
			}),
		]),
	});
});

test("sender defaults preserve each explicit override", async () => {
	const { default: getEmailFrom } =
		await import("../../utils/helpers/get-email-from.js");
	const emailOnly = await processConfig(
		{ ...config, email: { from: { email: "team@example.org" } } },
		{ resolvedDb: createAdapter("test"), skipValidation: true },
	);
	const nameOnly = await processConfig(
		{ ...config, email: { from: { name: "Our team" } } },
		{ resolvedDb: createAdapter("test"), skipValidation: true },
	);
	expect(getEmailFrom(emailOnly, "https://cms.example.com")).toEqual({
		email: "team@example.org",
		name: "Lucid CMS",
	});
	expect(getEmailFrom(nameOnly, "https://cms.example.com")).toEqual({
		email: "noreply@cms.example.com",
		name: "Our team",
	});
	expect(getEmailFrom(nameOnly, undefined)).toEqual({
		email: "noreply@example.com",
		name: "Our team",
	});
});

test("rejects plugin keys that aren't package names or simple keys", async () => {
	await expect(
		processConfig(
			{
				...config,
				url: "http://localhost:6543",
				secrets: "a".repeat(64),
				plugins: [{ key: "../escape" }],
			},
			{ resolvedDb: createAdapter("request") },
		),
	).rejects.toThrow("Use the package name");
});

test("checks field key formats and rejects keys that only differ by case", async () => {
	const withFields = (fields: string[]) =>
		processConfig(
			{
				...config,
				collections: [
					defineCollection({
						key: "pages",
						mode: "multiple",
						details: { labels: { singular: "Page", plural: "Pages" } },
						fields: fields.map((key) => field.text(key)),
					}),
				],
			},
			{ resolvedDb: createAdapter("test") },
		);

	await expect(withFields(["heroTitle", "hero_title"])).resolves.toBeDefined();
	await expect(withFields(["hero__title"])).rejects.toMatchObject({
		issues: [
			expect.objectContaining({
				message: expect.stringContaining('Invalid field key "hero__title".'),
			}),
		],
	});
	await expect(withFields(["heroTitle", "herotitle"])).rejects.toThrow(
		"Duplicate field keys found (heroTitle, herotitle) in collection: pages.",
	);
});

test("locale codes must be language tags", async () => {
	const withLocale = (code: string) =>
		processConfig(
			{
				...config,
				localization: {
					locales: [{ label: "Locale", code }],
					defaultLocale: code,
				},
			},
			{ resolvedDb: createAdapter("test") },
		);

	for (const code of ["en", "pt-BR", "zh-Hant"]) {
		await expect(withLocale(code)).resolves.toBeDefined();
	}
	for (const code of ["EN", "en_GB", "english"]) {
		await expect(withLocale(code)).rejects.toThrow("Use a language tag");
	}
});

test("auth methods accept boolean shorthands", async () => {
	const processed = await processConfig(
		{
			...config,
			auth: {
				password: false,
				magicLink: false,
				twoFactor: true,
				passkeys: false,
			},
		},
		{ resolvedDb: createAdapter("test"), skipValidation: true },
	);

	expect(processed.auth).toMatchObject({
		password: { enabled: false, schema: defaultPasswordSchema },
		magicLink: { enabled: false },
		twoFactor: { enabled: true, required: false },
		passkeys: { enabled: false },
	});
});
