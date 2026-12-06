import executeHooks from "../../libs/hooks/execute-hooks.js";
import { copy } from "../../libs/i18n/index.js";
import cacheKeys from "../../libs/kv/cache-keys.js";
import { invalidateHttpCacheTags } from "../../libs/kv/http-cache.js";
import getActor from "../../libs/permission/get-actor.js";
import { MediaRepository } from "../../libs/repositories/index.js";
import type { MediaActor } from "../../utils/media/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkMediaAccess from "./checks/check-media-access.js";
import clearContentMediaSingleCache from "./helpers/clear-content-media-cache.js";
import permanentlyDeleteMedia from "./helpers/permanently-delete-media.js";
import notifyChange from "./notify-change.js";

const deleteMultiplePermanently: ServiceFn<
	[
		{
			ids: number[];
			actor: MediaActor;
			userId: number;
		},
	],
	undefined
> = async (context, data) => {
	if (!data.ids || data.ids.length === 0) {
		return {
			error: undefined,
			data: undefined,
		};
	}

	const Media = new MediaRepository(context.db);

	const accessRes = await checkMediaAccess(context, {
		ids: data.ids,
		actor: data.actor,
		action: "delete",
	});
	if (accessRes.error) return accessRes;

	const existRes = await Media.selectMultiple({
		select: ["id"],
		where: [
			{
				key: "id",
				operator: "in",
				value: data.ids,
			},
		],
		validation: { enabled: true },
	});
	if (existRes.error) return existRes;

	const existing = new Set(existRes.data.map((r) => r.id));
	const missing = data.ids.filter((id) => !existing.has(id));
	if (missing.length > 0) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.media.not.found.message"),
				errors: {
					ids: {
						message: copy("server:core.documents.ids.not.found.partial", {
							data: {
								ids: existRes.data.map((m) => m.id).join(", "),
							},
						}),
					},
				},
				status: 404,
			},
			data: undefined,
		};
	}

	const actor = getActor(data);
	for (const id of data.ids) {
		const deleteRes = await permanentlyDeleteMedia(context, {
			id,
			invalidateCache: false,
			actor,
		});
		if (deleteRes.error) return deleteRes;
	}

	await Promise.all([
		...data.ids.map((id) => clearContentMediaSingleCache(context, id)),
		invalidateHttpCacheTags(context, [cacheKeys.http.tags.contentMedia]),
	]);

	const hookRes = await executeHooks(
		context,
		{
			service: "media",
			event: "afterDelete",
			config: context.config,
		},
		{
			meta: { actor },
			data: {
				ids: data.ids,
				hardDelete: true,
			},
		},
	);
	if (hookRes.error) return hookRes;

	const changed = await notifyChange(context, {
		change: { type: "deleted", permanent: true },
		ids: data.ids,
		actor,
	});
	if (changed.error) return changed;

	return {
		error: undefined,
		data: undefined,
	};
};

export default deleteMultiplePermanently;
