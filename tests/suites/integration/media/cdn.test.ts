import { describe, expect, migratedTo, requires, test } from "#harness/vitest";
import { HARNESS_CDN, readCdnPurges } from "#shared/config/cdn/plugin";
import { fetchCdn, getMedia, uploadMedia } from "#shared/helpers/media";

const STEP = "media/cdn";

describe("a CDN in front of the CMS", () => {
	requires("plugin:filesystem", "mode:host");

	test("keeps public files under their media's tags, and purges only media that changed", async ({
		migrations,
	}) => {
		const database = await migrations.database(migratedTo(STEP));

		await database.cms(STEP, async (admin) => {
			const kept = await uploadMedia(admin, { title: "Kept" });
			const edited = await uploadMedia(admin, { title: "Edited" });
			//* new files have nothing cached yet
			expect(await readCdnPurges(database.uploads)).toEqual([]);

			const { url } = await getMedia(admin, kept);
			expect(url.startsWith(`${HARNESS_CDN.url}/cdn/`)).toBe(true);
			const served = await fetchCdn(admin, url);
			expect(served.status).toBe(200);
			expect(served.headers.get(HARNESS_CDN.tagHeader)).toBe(
				`media,media-${kept}`,
			);

			const renamed = await admin.request({
				method: "PATCH",
				path: `/api/v1/media/${edited}`,
				body: { title: [{ localeCode: null, value: "Renamed" }] },
			});
			expect(renamed.status).toBe(204);
			await admin.request({ method: "DELETE", path: `/api/v1/media/${kept}` });

			expect(await readCdnPurges(database.uploads)).toEqual([
				[`media-${edited}`],
				[`media-${kept}`],
			]);
		});
	});
});
