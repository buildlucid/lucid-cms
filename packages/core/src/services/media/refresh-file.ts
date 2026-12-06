import constants from "../../constants/constants.js";
import type { LucidMedia } from "../../libs/db/tables/index.js";
import type { Update } from "../../libs/db/types.js";
import type { Actor } from "../../libs/permission/actor.js";
import { MediaRepository } from "../../libs/repositories/index.js";
import type { MediaStatus } from "../../types/response.js";
import mediaAdapterDataSchema from "../../utils/media/adapter-data.js";
import type { ServiceFn } from "../../utils/services/types.js";
import sendNotification from "../notifications/send.js";
import checkHasMediaStorage from "./checks/check-has-media-storage.js";
import { processingFailedNotification } from "./notifications/processing-failed.js";
import notifyChange from "./notify-change.js";

/**
 * Refreshes stored metadata from the media's adapter. A missing or timed-out file
 * can be marked failed. Only ready status recovers a failed file.
 * Returns null if the storage key is no longer associated with media.
 */
const refreshFile: ServiceFn<
	[{ adapterKey: string; key: string; actor: Actor }],
	{ id: number; status: MediaStatus } | null
> = async (context, data) => {
	const Media = new MediaRepository(context.db);
	const where = [
		{ key: "key", operator: "=", value: data.key },
		{ key: "storage_adapter_key", operator: "=", value: data.adapterKey },
	] as const;

	const foundRes = await Media.selectSingle({
		select: ["id"],
		where: [...where],
	});
	if (foundRes.error) return foundRes;
	if (!foundRes.data) return { error: undefined, data: null };

	//* a replace or delete that started first finishes before the file is read again
	const lockRes = await Media.lockForUpdate({ id: foundRes.data.id });
	if (lockRes.error) return lockRes;

	const mediaRes = await Media.selectSingle({
		select: [
			"id",
			"parent_media_id",
			"status",
			"e_tag",
			"width",
			"height",
			"duration",
			"storage_adapter_data",
			"file_name",
			"stored_at",
			"stored_by",
		],
		where: [{ key: "id", operator: "=", value: foundRes.data.id }, ...where],
	});
	if (mediaRes.error) return mediaRes;
	if (!mediaRes.data) return { error: undefined, data: null };
	const media = mediaRes.data;

	const storageRes = await checkHasMediaStorage(context, {
		adapterKey: data.adapterKey,
	});
	if (storageRes.error) return storageRes;

	//* only a file still processing runs out of time, so a ready file outlasts provider outages
	const pastDeadline =
		media.status === "processing" &&
		Date.now() - new Date(media.stored_at ?? 0).getTime() >
			constants.media.processingTimeoutSeconds * 1000;

	const metaRes = await storageRes.data.getMeta(context, { key: data.key });
	//* a provider that lost the file, or one still failing at the deadline, fails it
	if (metaRes.error && metaRes.error.status !== 404 && !pastDeadline) {
		return metaRes;
	}
	const meta = metaRes.data;

	const reported: MediaStatus = meta?.status ?? "failed";
	const status: MediaStatus =
		reported === "processing" && (pastDeadline || media.status === "failed")
			? "failed"
			: reported;
	const next = {
		status,
		e_tag: meta?.etag ?? media.e_tag,
		width: meta?.width ?? media.width,
		height: meta?.height ?? media.height,
		duration: meta?.duration ?? media.duration,
		storage_adapter_data:
			meta?.adapterData === undefined
				? media.storage_adapter_data
				: mediaAdapterDataSchema.nullable().parse(meta.adapterData),
	};
	const unchanged =
		next.status === media.status &&
		next.e_tag === media.e_tag &&
		next.width === media.width &&
		next.height === media.height &&
		next.duration === media.duration &&
		JSON.stringify(next.storage_adapter_data) ===
			JSON.stringify(media.storage_adapter_data);
	if (unchanged) {
		return { error: undefined, data: { id: media.id, status } };
	}

	const changes: Partial<Update<LucidMedia>> = {
		...next,
		updated_at: new Date().toISOString(),
	};
	const updateRes = await Media.updateSingle({
		where: [{ key: "id", operator: "=", value: media.id }, ...where],
		data: changes,
		returning: ["id"],
		validation: { enabled: true },
	});
	if (updateRes.error) return updateRes;

	const changed = await notifyChange(context, {
		ids:
			media.parent_media_id === null
				? [media.id]
				: [media.id, media.parent_media_id],
		change: { type: "updated" },
		actor: data.actor,
	});
	if (changed.error) return changed;

	//* whoever stored this file hears that it failed, once for the file
	if (
		status === "failed" &&
		media.status !== "failed" &&
		media.stored_by !== null
	) {
		const sent = await sendNotification(context, {
			definition: processingFailedNotification,
			key: `${media.id}:${data.key}`,
			recipients: [media.stored_by],
			data: { mediaId: media.id, fileName: media.file_name },
		});
		if (sent.error) return sent;
	}

	return {
		error: undefined,
		data: { id: media.id, status },
	};
};

export default refreshFile;
