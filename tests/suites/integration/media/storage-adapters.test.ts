import {
	describe,
	expect,
	type MigrationDatabase,
	migratedTo,
	requires,
	test,
} from "#harness/vitest";
import { VIDEO_STORAGE } from "#shared/config/video-storage/plugin";
import {
	fetchCdn,
	getMedia,
	listStoredKeys,
	replaceMedia,
} from "#shared/helpers/media";

const STEP = "media/video-storage";
const migrated = migratedTo(STEP);

describe("several storage adapters", () => {
	requires("plugin:filesystem", "mode:host");

	/** Stores an image and a video with the seed, and returns their rows. */
	const seed = async (database: MigrationDatabase) => {
		const run = await database.cli(STEP, "seed", VIDEO_STORAGE.seed);
		expect(run.code, run.output).toBe(0);

		const rows = await database.query((kysely) =>
			kysely
				.selectFrom("lucid_media")
				.select(["id", "key", "type", "storage_adapter_key"])
				.execute(),
		);
		const image = rows.find((row) => row.type === "image");
		const video = rows.find((row) => row.type === "video");
		if (!image || !video) throw new Error("The seed didn't store both files.");
		return { image, video };
	};

	test("store each file with the adapter for its type, and serve it from there", async ({
		migrations,
	}) => {
		const database = await migrations.database(migrated);
		const { image, video } = await seed(database);

		expect(image.storage_adapter_key).toBe("file-system");
		expect(video.storage_adapter_key).toBe(VIDEO_STORAGE.adapterKey);
		expect(await listStoredKeys(database.uploads)).toEqual(
			[image.key, `${VIDEO_STORAGE.folder}/${video.key}`].toSorted(),
		);

		await database.cms(STEP, async (admin) => {
			for (const [row, file] of [
				[image, VIDEO_STORAGE.image],
				[video, VIDEO_STORAGE.video],
			] as const) {
				const media = await getMedia(admin, row.id);
				const served = await fetchCdn(admin, media.url);
				expect(served.status).toBe(200);
				expect(new Uint8Array(await served.arrayBuffer())).toEqual(
					new Uint8Array(file.bytes),
				);
			}
		});
	});

	test("keep a file whose adapter was removed, refusing to replace or delete it", async ({
		migrations,
	}) => {
		const database = await migrations.database(migrated);
		const { image, video } = await seed(database);

		//* the setup's own config, without the video adapter
		await database.cms(null, async (admin, server) => {
			const media = await getMedia(admin, image.id);
			expect((await fetchCdn(server.session(), media.url)).status).toBe(200);

			const replaced = await replaceMedia(admin, video.id, VIDEO_STORAGE.video);
			expect(replaced.status).toBe(500);
			const deleted = await admin.request({
				method: "DELETE",
				path: `/api/v1/media/${video.id}/permanent`,
			});
			expect(deleted.status).toBe(500);
		});

		expect(await listStoredKeys(database.uploads)).toContain(
			`${VIDEO_STORAGE.folder}/${video.key}`,
		);
		const kept = await database.query((kysely) =>
			kysely
				.selectFrom("lucid_media")
				.select(["key", "storage_adapter_key"])
				.where("id", "=", video.id)
				.executeTakeFirst(),
		);
		expect(kept).toEqual({
			key: video.key,
			storage_adapter_key: VIDEO_STORAGE.adapterKey,
		});
	});
});
