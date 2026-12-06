import { afterAll, assert, beforeAll, expect, test } from "vitest";
import applyCollectionMigrations from "../../../libs/collection/apply-collection-migrations.js";
import defineCollection from "../../../libs/collection/define-collection.js";
import field from "../../../libs/collection/definitions/fields/field.js";
import planCollectionMigrations from "../../../libs/collection/plan-collection-migrations.js";
import { getTableNames } from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import { copy, createTranslationStore } from "../../../libs/i18n/index.js";
import createToolkit from "../../../libs/toolkit/create-toolkit.js";
import createServiceContext from "../../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import getTestConfig from "../../../utils/test-helpers/get-test-config.js";
import syncCollections from "../../sync/sync-collections.js";
import upsertSingle from "../upsert-single.js";
import { deleteDocumentJob } from "./delete-single.js";

const fixture = getTestConfig();
const DAY = 24 * 60 * 60 * 1000;
const collectionKey = "expiring-pages";

let context: ServiceContext;
let documentTable: string;

beforeAll(async () => {
	const config = await fixture.getConfig();
	context = createServiceContext({
		config: {
			...config,
			collections: [
				defineCollection({
					key: collectionKey,
					mode: "multiple",
					details: { labels: { singular: "Page", plural: "Pages" } },
					publishing: {
						workflow: {
							initial: "draft",
							stages: [
								{
									key: "draft",
									label: copy("admin:tests.draft", { defaultMessage: "Draft" }),
								},
							],
						},
					},
					fields: [field.text("title")],
				}),
			],
		},
		database: await fixture.getDatabase(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: { en: { admin: {}, server: {} } },
		}),
	});
	await fixture.migrate();
	expect((await syncCollections(context)).error).toBeUndefined();
	const plan = await planCollectionMigrations(context);
	assert(plan.data, JSON.stringify(plan.error));
	expect(
		(await applyCollectionMigrations(context, plan.data)).error,
	).toBeUndefined();
	const tables = await getTableNames(context, collectionKey);
	assert(tables.data, JSON.stringify(tables.error));
	documentTable = tables.data.document;
});
afterAll(() => fixture.destroy());

const createDocument = async (binnedAt: Date | null) => {
	const created = await upsertSingle(context, {
		collectionKey,
		userId: null,
		fields: [{ key: "title", type: "text", value: "Page" }],
	});
	assert(created.data, JSON.stringify(created.error));
	await context.db.kysely
		.updateTable(documentTable)
		.set({
			is_deleted: binnedAt !== null,
			deleted_at: binnedAt?.toISOString() ?? null,
		})
		.where("id", "=", created.data)
		.execute();
	return created.data;
};

test("deletes only documents still in the bin past their retention when the job runs", async () => {
	const retention = context.config.retention.deletedDocuments;
	const expired = await createDocument(
		new Date(Date.now() - (retention + 1) * DAY),
	);
	const restored = await createDocument(null);
	const binnedAgain = await createDocument(new Date());
	const alreadyDeleted = 2 ** 30;

	//* the inline queue runs each job before enqueueing returns
	for (const id of [expired, restored, binnedAgain, alreadyDeleted]) {
		const enqueued = await createToolkit(context).jobs.enqueueSingle({
			job: deleteDocumentJob,
			payload: { id, collectionKey, userId: null },
			actor: { type: "system" },
		});
		assert(enqueued.data, JSON.stringify(enqueued.error));
	}

	const remaining = await context.db.kysely
		.selectFrom(documentTable)
		.select("id")
		.where("id", "in", [expired, restored, binnedAgain])
		.orderBy("id")
		.execute();
	expect(remaining.map((document) => document.id)).toEqual([
		restored,
		binnedAgain,
	]);
	const jobs = await context.db.kysely
		.selectFrom("lucid_jobs")
		.select("status")
		.where("job_key", "=", deleteDocumentJob.key)
		.execute();
	expect(jobs).toEqual(
		Array.from({ length: 4 }, () => ({ status: "completed" })),
	);
});
