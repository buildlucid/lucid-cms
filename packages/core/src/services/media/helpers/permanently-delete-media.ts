import { copy } from "../../../libs/i18n/index.js";
import cacheKeys from "../../../libs/kv/cache-keys.js";
import { invalidateHttpCacheTags } from "../../../libs/kv/http-cache.js";
import type { Actor } from "../../../libs/permission/actor.js";
import {
	MediaRepository,
	ProcessedImagesRepository,
	UsersRepository,
} from "../../../libs/repositories/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import notifyDependants from "../../document-references/notify-dependants.js";
import removeTarget from "../../document-references/remove-target.js";
import notifyChange from "../notify-change.js";
import deleteMediaObject from "../strategies/delete.js";
import clearContentMediaSingleCache from "./clear-content-media-cache.js";
import purgeSharedMediaCache from "./purge-shared-media-cache.js";

/**
 * Permanently deletes owned descendants before their parent. Stored files go once the transaction
 * commits. See `strategies/delete.ts`.
 */
const permanentlyDeleteMedia: ServiceFn<
	[
		{
			id: number;
			invalidateCache?: boolean;
			/** Who deleted it, passed to change hooks. */
			actor: Actor;
		},
	],
	undefined
> = async (context, data) => {
	const Media = new MediaRepository(context.db);
	const ProcessedImages = new ProcessedImagesRepository(context.db);

	const lockRes = await Media.lockForUpdate({ id: data.id });
	if (lockRes.error) return lockRes;

	const getMediaRes = await Media.selectSingleById({
		id: data.id,
		includeOwned: true,
		validation: {
			enabled: true,
			defaultError: {
				code: "media_not_found",
				message: copy("server:core.media.not.found.message"),
				status: 404,
			},
		},
	});
	if (getMediaRes.error) return getMediaRes;

	const childrenRes = await Media.selectMultiple({
		select: ["id"],
		where: [
			{ key: "parent_media_id", operator: "=", value: getMediaRes.data.id },
		],
		validation: { enabled: true },
	});
	if (childrenRes.error) return childrenRes;

	const childDeleteResults = await Promise.all(
		childrenRes.data.map((child) =>
			permanentlyDeleteMedia(context, {
				id: child.id,
				invalidateCache: false,
				actor: data.actor,
			}),
		),
	);
	const failedChildDelete = childDeleteResults.find((result) => result.error);
	if (failedChildDelete) return failedChildDelete;

	const processedImagesRes = await ProcessedImages.selectMultiple({
		select: ["key", "storage_adapter_key", "file_size"],
		where: [{ key: "media_key", operator: "=", value: getMediaRes.data.key }],
		validation: { enabled: true },
	});
	if (processedImagesRes.error) return processedImagesRes;

	const deletedObject = await deleteMediaObject(context, {
		file: {
			key: getMediaRes.data.key,
			adapterKey: getMediaRes.data.storage_adapter_key,
			size: getMediaRes.data.file_size,
		},
		processed: processedImagesRes.data.map((image) => ({
			key: image.key,
			adapterKey: image.storage_adapter_key,
			size: image.file_size,
		})),
	});
	if (deletedObject.error) return deletedObject;

	const Users = new UsersRepository(context.db);
	const users = await Users.selectProfilePictureUserIds({
		mediaIds: [data.id],
	});
	if (users.error) return users;

	const deletedMedia = await Media.deleteSingle({
		where: [{ key: "id", operator: "=", value: data.id }],
		validation: { enabled: true },
	});
	if (deletedMedia.error) return deletedMedia;

	const changedUsers = await notifyDependants(context, {
		resource: "users",
		table: "lucid_users",
		ids: users.data,
		actor: data.actor,
	});
	if (changedUsers.error) return changedUsers;

	const removedReferences = await removeTarget(context, {
		resource: "media",
		table: "lucid_media",
		ids: [data.id],
		actor: data.actor,
	});
	if (removedReferences.error) return removedReferences;

	if (data.invalidateCache !== false) {
		await Promise.all([
			clearContentMediaSingleCache(context, data.id),
			invalidateHttpCacheTags(context, [cacheKeys.http.tags.contentMedia]),
		]);
	}
	//* purged for every caller, as the bin's expiry job doesn't notify the change, and those that
	//* clear the API caches once themselves still need each file purged
	await purgeSharedMediaCache(context, [data.id]);

	const changed = await notifyChange(context, {
		change: { type: "deleted", permanent: true },
		ids: childrenRes.data.map((child) => child.id),
		actor: data.actor,
	});
	if (changed.error) return changed;

	return {
		error: undefined,
		data: undefined,
	};
};

export default permanentlyDeleteMedia;
