import { copy } from "../../libs/i18n/index.js";
import cacheKeys from "../../libs/kv/cache-keys.js";
import { invalidateHttpCacheTags } from "../../libs/kv/http-cache.js";
import { MediaRepository } from "../../libs/repositories/index.js";
import { getMediaOwnership, type MediaActor } from "../../utils/media/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkFolderAccess from "../media-folders/checks/check-folder-access.js";
import mediaAccessError from "./checks/media-access-error.js";
import clearContentMediaSingleCache from "./helpers/clear-content-media-cache.js";

const moveFolder: ServiceFn<
	[
		{
			id: number;
			folderId: number | null;
			actor: MediaActor;
			userId: number;
		},
	],
	number | undefined
> = async (context, data) => {
	const Media = new MediaRepository(context.db);

	const folderAccessRes = await checkFolderAccess(context, {
		folderId: data.folderId,
	});
	if (folderAccessRes.error) return folderAccessRes;

	const mediaRes = await Media.selectSingleById({
		id: data.id,
		validation: {
			enabled: true,
			defaultError: {
				code: "media_not_found",
				message: copy("server:core.media.not.found.message"),
				status: 404,
			},
		},
	});
	if (mediaRes.error) return mediaRes;

	const ownership = getMediaOwnership(mediaRes.data);
	const accessError = mediaAccessError({
		actor: data.actor,
		ownership,
		action: "update",
	});
	if (accessError) return { error: accessError, data: undefined };

	if (ownership.type !== "library") {
		return {
			error: {
				type: "basic",
				message: copy("server:core.media.personal.library.required"),
				status: 400,
			},
			data: undefined,
		};
	}

	if (mediaRes.data.is_deleted) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.media.move.deleted.denied"),
				status: 400,
			},
		};
	}

	const mediaUpdateRes = await Media.updateSingle({
		where: [
			{
				key: "id",
				operator: "=",
				value: data.id,
			},
		],
		data: {
			folder_id: data.folderId,
			updated_by: data.userId,
		},
		returning: ["id"],
		validation: {
			enabled: true,
		},
	});
	if (mediaUpdateRes.error) return mediaUpdateRes;

	await Promise.all([
		clearContentMediaSingleCache(context, data.id),
		invalidateHttpCacheTags(context, [cacheKeys.http.tags.contentMedia]),
	]);

	return {
		error: undefined,
		data: mediaUpdateRes.data.id,
	};
};

export default moveFolder;
