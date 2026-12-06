import type z from "zod";
import executeHooks from "../../libs/hooks/execute-hooks.js";
import cacheKeys from "../../libs/kv/cache-keys.js";
import { invalidateHttpCacheTags } from "../../libs/kv/http-cache.js";
import { UsersRepository } from "../../libs/repositories/index.js";
import type { inputSchema } from "../../libs/toolkit/media/notify-change/schema.js";
import type { ServiceFn } from "../../utils/services/types.js";
import notifyDependants from "../document-references/notify-dependants.js";
import clearContentMediaSingleCache from "./helpers/clear-content-media-cache.js";
import purgeSharedMediaCache from "./helpers/purge-shared-media-cache.js";

/**
 * Invalidates content API caches, queues a shared-cache purge for commit and
 * runs change subscribers even for media that has been deleted.
 */
const notifyChange: ServiceFn<
	[z.output<typeof inputSchema>],
	undefined
> = async (context, data) => {
	const ids = [...new Set(data.ids)];
	if (ids.length === 0) return { error: undefined, data: undefined };

	await Promise.all([
		...ids.map((id) => clearContentMediaSingleCache(context, id)),
		invalidateHttpCacheTags(context, [cacheKeys.http.tags.contentMedia]),
		purgeSharedMediaCache(context, data.change?.type === "created" ? [] : ids),
	]);

	const emitted = await executeHooks(
		context,
		{
			service: "media",
			event: "afterChange",
			config: context.config,
		},
		{
			meta: { actor: data.actor },
			data: { ids, ...(data.change ? { change: data.change } : {}) },
		},
	);
	if (emitted.error) return emitted;

	const related = await notifyDependants(context, {
		resource: "media",
		table: "lucid_media",
		ids,
		actor: data.actor,
	});
	if (related.error) return related;

	const Users = new UsersRepository(context.db);

	const users = await Users.selectProfilePictureUserIds({ mediaIds: ids });
	if (users.error) return users;

	return notifyDependants(context, {
		resource: "users",
		table: "lucid_users",
		ids: users.data,
		actor: data.actor,
	});
};

export default notifyChange;
