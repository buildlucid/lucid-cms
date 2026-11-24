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
import { RECORDS_TABLE, SETTINGS_COLLECTION_KEY } from "./constants.js";
import cookies from "./plugin.js";
import type { ConsentRecordsTables } from "./services/records/tables.js";

test("records the policy rendered to the visitor until the decision expires", async () => {
	const directory = await mkdtemp(path.join(tmpdir(), "lucid-cookies-"));
	const url = "http://localhost:6543";
	const host = await createLucidHost({
		definition: defineConfig({
			runtime: node,
			db: sqlite({ database: path.join(directory, "cookies.sqlite") }),
			config: () => ({
				url,
				secrets: "a".repeat(64),
				logger: { level: "silent" },
				plugins: [
					cookies({ recording: { retentionDays: 1, rateLimit: false } }),
				],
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
	try {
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
		const settings = await toolkit.cookies?.get();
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

		await db
			.updateTable(RECORDS_TABLE)
			.set({ created_at: "2020-01-01T00:00:00.000Z" })
			.execute();
		const job = host.config.jobs.find(
			({ key }) => key === "cookies:prune-records",
		);
		assert(job);
		expect(
			(await toolkit.jobs.enqueueJob({ job, payload: null })).error,
		).toBeUndefined();
		await expect.poll(rows).toEqual([]);
	} finally {
		await invocation.destroy();
		await host.destroy();
		await rm(directory, { recursive: true, force: true });
	}
});
