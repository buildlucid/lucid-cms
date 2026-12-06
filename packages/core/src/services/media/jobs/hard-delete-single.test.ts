import { randomUUID } from "node:crypto";
import { afterAll, assert, beforeAll, expect, test, vi } from "vitest";
import { createTranslationStore } from "../../../libs/i18n/index.js";
import createToolkit from "../../../libs/toolkit/create-toolkit.js";
import createServiceContext from "../../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import getTestConfig from "../../../utils/test-helpers/get-test-config.js";
import { hardDeleteSingleMediaJob } from "./hard-delete-single.js";

//* the test config has no storage adapter to delete files from
const mocks = vi.hoisted(() => ({
	permanentlyDeleteMedia: vi.fn(async () => ({
		error: undefined,
		data: undefined,
	})),
}));
vi.mock("../helpers/permanently-delete-media.js", () => ({
	default: mocks.permanentlyDeleteMedia,
}));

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

const insertMedia = async (binnedAt: Date | null) => {
	const media = await context.db.kysely
		.insertInto("lucid_media")
		.values({
			key: `${randomUUID()}.png`,
			uid: randomUUID(),
			origin: "human",
			type: "image",
			mime_type: "image/png",
			file_extension: "png",
			file_size: 1,
			storage_adapter_key: "test",
			public: false,
			is_deleted: binnedAt !== null,
			deleted_at: binnedAt?.toISOString() ?? null,
		})
		.returning("id")
		.executeTakeFirstOrThrow();
	return media.id;
};

test("deletes only media still in the bin past its retention when the job runs", async () => {
	const retention = context.config.retention.deletedMedia;
	const expired = await insertMedia(
		new Date(Date.now() - (retention + 1) * DAY),
	);
	const restored = await insertMedia(null);
	const binnedAgain = await insertMedia(new Date());
	const alreadyDeleted = 2 ** 30;

	//* the inline queue runs each job before enqueueing returns
	for (const mediaId of [expired, restored, binnedAgain, alreadyDeleted]) {
		const enqueued = await createToolkit(context).jobs.enqueueSingle({
			job: hardDeleteSingleMediaJob,
			payload: { mediaId },
			actor: { type: "system" },
		});
		assert(enqueued.data, JSON.stringify(enqueued.error));
	}

	expect(
		mocks.permanentlyDeleteMedia.mock.calls.map(([, data]) => data),
	).toEqual([{ id: expired, actor: { type: "system" } }]);
	const jobs = await context.db.kysely
		.selectFrom("lucid_jobs")
		.select("status")
		.where("job_key", "=", hardDeleteSingleMediaJob.key)
		.execute();
	expect(jobs).toEqual(
		Array.from({ length: 4 }, () => ({ status: "completed" })),
	);
});
