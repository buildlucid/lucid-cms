import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "@lucidcms/core";
import {
	createLucidHost,
	handleDevTask,
	inlineQueueAdapter,
} from "@lucidcms/core/runtime";
import { node } from "@lucidcms/node";
import { sqlite } from "@lucidcms/sqlite";
import { assert, expect, test } from "vitest";
import {
	EXPORT_PATH,
	RECORDS_PATH,
	RECORDS_TABLE,
	SETTINGS_COLLECTION_KEY,
	SETTINGS_PATH,
} from "./constants.js";
import cookies from "./plugin.js";
import exportRecords from "./services/records/export-records.js";
import type { ConsentRecordsTables } from "./services/records/tables.js";
import type { CookiesPluginOptions } from "./types.js";

const url = "http://localhost:6543";

/** Starts a migrated CMS with the plugin, in a folder of its own that `stop` removes. */
const startHost = async (options: CookiesPluginOptions) => {
	const directory = await mkdtemp(path.join(tmpdir(), "lucid-cookies-"));
	const host = await createLucidHost({
		definition: defineConfig({
			runtime: node,
			db: sqlite({ database: path.join(directory, "cookies.sqlite") }),
			config: () => ({
				url,
				secrets: "a".repeat(64),
				logger: { level: "silent" },
				plugins: [cookies(options)],
			}),
		}),
		runtimeContext: {
			runtime: "node",
			compiled: false,
			buildModule: null,
			getConnectionInfo: () => ({}),
		},
		databaseScope: "runtime",
		adapterOverrides: { queue: inlineQueueAdapter() },
	});
	const invocation = host.createInvocation();
	const migration = await handleDevTask({
		request: new Request(`${url}/__lucid/tasks/migrate`, {
			method: "POST",
			headers: { "x-lucid-task-token": "test" },
			body: JSON.stringify({ yes: true, quiet: true }),
		}),
		host,
		dev: { token: "test", migrations: [], seeds: [] },
	});
	expect(await migration?.json()).toEqual({
		result: { status: "complete", migrated: true },
	});

	return {
		host,
		invocation,
		stop: async () => {
			await invocation.destroy();
			await host.destroy();
			await rm(directory, { recursive: true, force: true });
		},
	};
};

/** Runs the plugin's `configure` over the parts of a config draft it adds to. */
const configure = (options?: CookiesPluginOptions) => {
	const draft = {
		url,
		collections: [] as Array<{ key: string }>,
		admin: { slots: [] as Array<{ key: string }> },
		migrations: [] as Array<{ name: string }>,
		jobs: [] as Array<{ key: string }>,
		http: { routes: [] as Array<{ path: string }> },
		hooks: [] as unknown[],
	};
	cookies(options).configure?.(draft as never);
	return draft;
};

test("keeps the clean-up and the export while recording is paused, so earlier records still expire as promised", () => {
	const paths = (draft: ReturnType<typeof configure>) =>
		draft.http.routes.map((route) => route.path);
	const off = configure();
	const on = configure({ recording: true });
	const paused = configure({
		recording: { enabled: false, retentionDays: 365 },
	});

	//* a site that never records has no table to keep or clear
	expect(off.migrations).toEqual([]);
	expect(off.jobs).toEqual([]);
	expect(off.admin.slots).toEqual([]);
	expect(paths(on)).toEqual(
		expect.arrayContaining([SETTINGS_PATH, RECORDS_PATH, EXPORT_PATH]),
	);
	expect(paused.migrations).toHaveLength(1);
	expect(paused.jobs.map((job) => job.key)).toEqual(["cookies:prune-records"]);
	expect(paused.admin.slots.map((slot) => slot.key)).toContain(
		"@lucidcms/cookies:export-records",
	);
	expect(paths(paused)).toContain(EXPORT_PATH);
	expect(paths(paused)).not.toContain(RECORDS_PATH);
});

test("records the policy rendered to the visitor until the decision expires", async () => {
	const { host, invocation, stop } = await startHost({
		recording: { retentionDays: 1, rateLimit: false },
	});
	try {
		const toolkit = await invocation.getToolkit();
		const target = {
			collectionKey: SETTINGS_COLLECTION_KEY,
			actor: { type: "system" } as const,
		};
		const created = await toolkit.documents.createSingle({
			...target,
			data: {
				fields: {
					consentVersion: "1",
					bannerTitle: "Original notice",
					categories: [
						{
							fields: {
								key: "analytics",
								cookies: [{ fields: { name: "_ga" } }],
							},
						},
					],
				},
			},
		});
		assert(created.data, JSON.stringify(created.error));
		const settings = await toolkit.cookies?.getSettings();
		assert(settings?.data?.recording, JSON.stringify(settings?.error));
		const { endpoint, token } = settings.data.recording;

		const changed = await toolkit.documents.updateSingle({
			...target,
			id: created.data.id,
			data: { fields: { consentVersion: "2", bannerTitle: "Updated notice" } },
		});
		expect(changed.error).toBeUndefined();

		const decision = {
			eventId: crypto.randomUUID(),
			consentId: crypto.randomUUID(),
			action: "accept",
			categories: { essential: true, analytics: true },
			token,
		};
		const post = (payload: typeof decision) =>
			invocation.handle({
				request: new Request(endpoint, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(payload),
				}),
			});
		expect(
			(
				await post({
					...decision,
					categories: { essential: true, analytics: false },
				})
			).status,
		).toBe(400);
		const invalidToken = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
		expect((await post({ ...decision, token: invalidToken })).status).toBe(400);
		expect((await post(decision)).status).toBe(204);
		expect((await post(decision)).status).toBe(204);

		const context = await invocation.getServiceContext();
		const db = context.db.kysely.$extendTables<ConsentRecordsTables>();
		const rows = () => db.selectFrom(RECORDS_TABLE).selectAll().execute();
		const records = await rows();
		expect(records).toHaveLength(1);
		const [record] = records;
		assert(record);
		expect(JSON.parse(record.policy)).toMatchObject({
			consentVersion: "1",
			bannerTitle: "Original notice",
		});

		//* the export names the policy each visitor saw, with a column per category
		const exported = await exportRecords(context, { days: 1 });
		expect(exported.data?.split("\r\n")).toEqual([
			"Recorded,Consent ID,Action,Consent version,Language,Version,essential,analytics",
			`${record.created_at},${decision.consentId},accept,1,,latest,yes,yes`,
		]);

		await db
			.updateTable(RECORDS_TABLE)
			.set({ created_at: "2020-01-01T00:00:00.000Z" })
			.execute();
		const job = host.config.jobs.find(
			({ key }) => key === "cookies:prune-records",
		);
		assert(job);
		expect(
			(
				await toolkit.jobs.enqueueSingle({
					job,
					payload: null,
					actor: { type: "system" },
				})
			).error,
		).toBeUndefined();
		await expect.poll(rows).toEqual([]);
	} finally {
		await stop();
	}
});

test("reads any version on the server, and only the ones websites are given over the public route", async () => {
	const { invocation, stop } = await startHost({
		publishing: {
			environments: [{ key: "production", label: "Production" }],
		},
		recording: { enabled: false },
	});
	try {
		const toolkit = await invocation.getToolkit();
		const created = await toolkit.documents.createSingle({
			collectionKey: SETTINGS_COLLECTION_KEY,
			actor: { type: "system" },
			data: { fields: { consentVersion: "1", bannerTitle: "Draft notice" } },
		});
		assert(created.data, JSON.stringify(created.error));
		const read = (version: string) =>
			invocation.handle({
				request: new Request(
					`${url}/api/v1/content/e${SETTINGS_PATH}?version=${version}`,
				),
			});

		//* a site on latest draws the unpublished settings itself
		const latest = await toolkit.cookies?.getSettings({ version: "latest" });
		expect(latest?.data?.policy.bannerTitle).toBe("Draft notice");
		//* recording is paused, so pages are given nowhere to record a decision
		expect(latest?.data?.recording).toBeNull();
		expect((await read("latest")).status).toBe(400);
		const published = await read("production");
		expect(published.status).toBe(200);
		expect(await published.json()).toMatchObject({ data: null });
	} finally {
		await stop();
	}
});
