import { randomUUID } from "node:crypto";
import { afterAll, assert, beforeAll, expect, test } from "vitest";
import { createTranslationStore } from "../../../libs/i18n/index.js";
import createToolkit from "../../../libs/toolkit/create-toolkit.js";
import createServiceContext from "../../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import getTestConfig from "../../../utils/test-helpers/get-test-config.js";
import { deleteUserJob } from "./delete-single.js";

const fixture = getTestConfig();
const DAY = 24 * 60 * 60 * 1000;

let context: ServiceContext;

beforeAll(async () => {
	await fixture.migrate();
	context = createServiceContext({
		config: await fixture.getConfig(),
		database: await fixture.getDatabase(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: {},
		}),
	});
});
afterAll(() => fixture.destroy());

const insertUser = async (binnedAt: Date | null) => {
	const name = randomUUID();
	const user = await context.db.kysely
		.insertInto("lucid_users")
		.values({
			email: `${name}@example.test`,
			username: name,
			secret: "test",
			is_deleted: binnedAt !== null,
			deleted_at: binnedAt?.toISOString() ?? null,
		})
		.returning("id")
		.executeTakeFirstOrThrow();
	return user.id;
};

test("deletes only users still in the bin past their retention when the job runs", async () => {
	const retention = context.config.retention.deletedUsers;
	const expired = await insertUser(
		new Date(Date.now() - (retention + 1) * DAY),
	);
	const restored = await insertUser(null);
	const binnedAgain = await insertUser(new Date());
	const alreadyDeleted = 2 ** 30;

	//* the inline queue runs each job before enqueueing returns
	for (const id of [expired, restored, binnedAgain, alreadyDeleted]) {
		const enqueued = await createToolkit(context).jobs.enqueueSingle({
			job: deleteUserJob,
			payload: { id },
			actor: { type: "system" },
		});
		assert(enqueued.data, JSON.stringify(enqueued.error));
	}

	const remaining = await context.db.kysely
		.selectFrom("lucid_users")
		.select("id")
		.where("id", "in", [expired, restored, binnedAgain])
		.orderBy("id")
		.execute();
	expect(remaining.map((user) => user.id)).toEqual([restored, binnedAgain]);
	const jobs = await context.db.kysely
		.selectFrom("lucid_jobs")
		.select("status")
		.where("job_key", "=", deleteUserJob.key)
		.execute();
	expect(jobs).toEqual(
		Array.from({ length: 4 }, () => ({ status: "completed" })),
	);
});
