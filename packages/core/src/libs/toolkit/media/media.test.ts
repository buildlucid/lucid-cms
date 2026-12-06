import { randomUUID } from "node:crypto";
import { afterAll, assert, beforeAll, expect, test, vi } from "vitest";
import syncLocales from "../../../services/sync/sync-locales.js";
import createServiceContext from "../../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import getTestConfig from "../../../utils/test-helpers/get-test-config.js";
import { createTranslationStore } from "../../i18n/index.js";
import {
	invalidateHttpCacheTag,
	invalidateHttpCacheTags,
} from "../../kv/http-cache.js";
import { Permissions } from "../../permission/definitions.js";
import createToolkit from "../create-toolkit.js";

vi.mock(import("../../kv/http-cache.js"), async (importOriginal) => {
	const actual = await importOriginal();
	return {
		...actual,
		invalidateHttpCacheTag: vi.fn(actual.invalidateHttpCacheTag),
		invalidateHttpCacheTags: vi.fn(actual.invalidateHttpCacheTags),
	};
});

const fixture = getTestConfig();
let context: ServiceContext;

beforeAll(async () => {
	const config = await fixture.getConfig();
	context = createServiceContext({
		config: {
			...config,
			localization: {
				defaultLocale: "en",
				locales: [{ code: "en", label: "English" }],
			},
		},
		database: await fixture.getDatabase(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: { en: { admin: {}, server: {} } },
		}),
	});
	await fixture.migrate();
	expect((await syncLocales(context)).error).toBeUndefined();
});
afterAll(() => fixture.destroy());

const insertUser = async (superAdmin: boolean, permissions: string[] = []) => {
	const user = await context.db.kysely
		.insertInto("lucid_users")
		.values({
			email: `${randomUUID()}@example.test`,
			username: randomUUID(),
			secret: "test",
			super_admin: superAdmin,
		})
		.returning("id")
		.executeTakeFirstOrThrow();
	if (permissions.length === 0) return user.id;

	const role = await context.db.kysely
		.insertInto("lucid_roles")
		.values({ name: randomUUID(), description: null, key: null, locked: false })
		.returning("id")
		.executeTakeFirstOrThrow();
	await context.db.kysely
		.insertInto("lucid_user_roles")
		.values({ user_id: user.id, role_id: role.id })
		.execute();
	await context.db.kysely
		.insertInto("lucid_role_permissions")
		.values(
			permissions.map((permission) => ({
				role_id: role.id,
				permission,
				core: true,
			})),
		)
		.execute();
	return user.id;
};

const insertMedia = (ownerUserId: number | null = null) =>
	context.db.kysely
		.insertInto("lucid_media")
		.values({
			key: randomUUID(),
			uid: randomUUID(),
			storage_adapter_key: "test",
			origin: "human",
			type: "image",
			mime_type: "image/png",
			file_extension: "png",
			file_name: "photo.png",
			file_size: 1,
			owner_user_id: ownerUserId,
		})
		.returning("id")
		.executeTakeFirstOrThrow();

test("media writes check a user actor's permissions and record their agent run", async () => {
	const media = await insertMedia();
	const runId = randomUUID();
	await context.db.kysely
		.insertInto("lucid_agent_attributions")
		.values({ run_id: runId, agent_key: "librarian", system: false })
		.execute();
	const toolkit = createToolkit(context);
	const title = [{ localeCode: "en", value: "Renamed" }];

	const denied = await toolkit.media.updateSingle({
		id: media.id,
		actor: { type: "user", userId: await insertUser(false) },
		title,
	});
	expect(denied.error?.status).toBe(403);

	const admin = await insertUser(true);
	const updated = await toolkit.media.updateSingle({
		id: media.id,
		actor: { type: "user", userId: admin, agentRunId: runId },
		title,
	});
	expect(updated.error).toBeUndefined();
	expect(
		await context.db.kysely
			.selectFrom("lucid_media")
			.select(["updated_by", "updated_by_run_id"])
			.where("id", "=", media.id)
			.executeTakeFirstOrThrow(),
	).toEqual({ updated_by: admin, updated_by_run_id: runId });
});

test("reads reach every media item for the system, and library media with libraryOnly", async () => {
	const library = await insertMedia();
	const personal = await insertMedia(await insertUser(false));
	const toolkit = createToolkit(context);
	const ids = { id: [library.id, personal.id] };
	const listed = async (libraryOnly: boolean) =>
		(
			await toolkit.media.getMultiple({
				libraryOnly,
				filter: { ...ids, ownership: ["library", "user"] },
			})
		).data?.items.map((item) => item.id);

	expect((await toolkit.media.getSingle({ id: personal.id })).data?.id).toBe(
		personal.id,
	);
	expect(
		(await toolkit.media.getSingle({ id: personal.id, libraryOnly: true }))
			.error?.status,
	).toBe(404);
	expect(await listed(false)).toEqual(
		expect.arrayContaining([library.id, personal.id]),
	);
	expect(await listed(true)).toEqual([library.id]);
});

test("lists refuse filter keys media doesn't have, alone or in an OR group", async () => {
	const toolkit = createToolkit(context);

	expect(
		// @ts-expect-error the filter's keys are typed
		(await toolkit.media.getMultiple({ filter: { tpye: "image" } })).error
			?.status,
	).toBe(400);
	expect(
		(
			await toolkit.media.getMultiple({
				// @ts-expect-error the filter's keys are typed
				filter: [{ type: "image" }, { tpye: "video" }],
			})
		).error?.status,
	).toBe(400);
});

test("lists include audio transcripts only when asked", async () => {
	const audio = await context.db.kysely
		.insertInto("lucid_media")
		.values({
			key: randomUUID(),
			uid: randomUUID(),
			storage_adapter_key: "test",
			origin: "human",
			type: "audio",
			mime_type: "audio/mpeg",
			file_extension: "mp3",
			file_name: "welcome.mp3",
			file_size: 1,
		})
		.returning("id")
		.executeTakeFirstOrThrow();
	await context.db.kysely
		.insertInto("lucid_media_translations")
		.values({
			media_id: audio.id,
			locale_code: "en",
			transcript: "Hello and welcome.",
		})
		.execute();
	const list = async (include?: "transcripts"[]) => {
		const res = await createToolkit(context).media.getMultiple({
			filter: { id: audio.id },
			include,
		});
		assert(res.data, JSON.stringify(res.error));
		return res.data.items[0];
	};

	expect(await list()).not.toHaveProperty("transcript");
	expect(await list(["transcripts"])).toMatchObject({
		transcript: { en: "Hello and welcome." },
	});
});

test("notifyChange clears the content API's media caches after direct writes", async () => {
	const media = await insertMedia();
	const toolkit = createToolkit(context);

	expect(
		(
			await toolkit.media.notifyChange({
				ids: [media.id],
				actor: { type: "system" },
			})
		).error,
	).toBeUndefined();
	expect(invalidateHttpCacheTag).toHaveBeenCalledWith(
		context,
		`content-media:${media.id}`,
	);
	expect(invalidateHttpCacheTags).toHaveBeenCalledWith(context, [
		"content-media",
	]);
});

test("folders are created by the system or users with media:create, and listed by parent", async () => {
	const toolkit = createToolkit(context);
	const title = randomUUID();
	const denied = await toolkit.media.folders.createSingle({
		title,
		actor: { type: "user", userId: await insertUser(false) },
	});
	expect(denied.error?.status).toBe(403);

	const parent = await toolkit.media.folders.createSingle({
		title,
		actor: { type: "system" },
	});
	assert(parent.data, JSON.stringify(parent.error));
	const creator = await insertUser(false, [Permissions.MediaCreate]);
	const child = await toolkit.media.folders.createSingle({
		title,
		parentFolderId: parent.data.id,
		actor: { type: "user", userId: creator },
	});
	assert(child.data, JSON.stringify(child.error));

	const listed = async (parentFolderId: number | null) =>
		(
			await toolkit.media.folders.getMultiple({
				filter: { title, parentFolderId },
			})
		).data?.items;
	expect(await listed(null)).toEqual([
		expect.objectContaining({ id: parent.data.id, createdBy: null }),
	]);
	expect(await listed(parent.data.id)).toEqual([
		expect.objectContaining({ id: child.data.id, createdBy: creator }),
	]);
});
