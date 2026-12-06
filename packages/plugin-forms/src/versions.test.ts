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
	FORMS_COLLECTION_KEY,
	routes,
	SUBMISSIONS_COLLECTION_KEY,
} from "./constants.js";
import forms from "./plugin.js";

const url = "http://localhost:6544";

test("lets a site on latest draw and send an unpublished form, which the public routes otherwise refuse", async () => {
	const directory = await mkdtemp(path.join(tmpdir(), "lucid-forms-"));
	const host = await createLucidHost({
		definition: defineConfig({
			runtime: node,
			db: sqlite({ database: path.join(directory, "forms.sqlite") }),
			config: () => ({
				url,
				secrets: "a".repeat(64),
				logger: { level: "silent" },
				plugins: [
					forms({
						//* websites are given production, so latest holds what isn't published yet
						builder: {
							publishing: {
								environments: [{ key: "production", label: "Production" }],
							},
						},
						rateLimit: false,
					}),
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
		const created = await toolkit.documents.createSingle({
			collectionKey: FORMS_COLLECTION_KEY,
			actor: { type: "system" },
			data: {
				fields: { label: "Draft", key: "draft" },
				bricks: {
					builder: [
						{
							key: "form-email",
							fields: {
								fieldLabel: "Email",
								fieldKey: "email",
								fieldRequired: true,
							},
						},
					],
				},
			},
		});
		assert(created.data, JSON.stringify(created.error));
		const formUrl = `${url}${routes.contentPrefix}${routes.content}/draft`;
		const read = (query: string) =>
			invocation.handle({ request: new Request(`${formUrl}${query}`) });
		const post = (target: URL) =>
			invocation.handle({
				request: new Request(target, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ email: "ada@example.com" }),
				}),
			});

		//* websites can't read it: it isn't in production, and latest isn't theirs to ask for
		expect((await read("")).status).toBe(404);
		expect((await read("?version=latest")).status).toBe(400);

		//* the server draws it, and only the form it drew can be sent to latest
		const drawn = await toolkit.forms?.getSingle({
			key: "draft",
			version: "latest",
		});
		assert(drawn?.data, JSON.stringify(drawn?.error));
		const action = new URL(drawn.data.action);
		const unsigned = new URL(action);
		unsigned.searchParams.delete("token");
		const anotherForm = new URL(
			action.href.replace("/forms/draft/", "/forms/another/"),
		);

		expect((await post(unsigned)).status).toBe(400);
		expect((await post(anotherForm)).status).toBe(400);
		expect((await post(action)).status).toBe(200);
		const stored = await toolkit.documents.getMultiple({
			collectionKey: SUBMISSIONS_COLLECTION_KEY,
			version: "latest",
		});
		expect(stored.data?.items).toHaveLength(1);
	} finally {
		await invocation.destroy();
		await host.destroy();
		await rm(directory, { recursive: true, force: true });
	}
});
