import type { LucidMedia } from "../../libs/db/tables/index.js";
import type { Update } from "../../libs/db/types.js";
import formatter from "../../libs/formatters/index.js";
import executeHooks from "../../libs/hooks/execute-hooks.js";
import { copy } from "../../libs/i18n/index.js";
import cacheKeys from "../../libs/kv/cache-keys.js";
import { invalidateHttpCacheTags } from "../../libs/kv/http-cache.js";
import getActor from "../../libs/permission/get-actor.js";
import {
	MediaRepository,
	MediaTranslationsRepository,
} from "../../libs/repositories/index.js";
import type {
	MediaCropInput,
	MediaOrigin,
	MediaOwnership,
	MediaType,
} from "../../types/response.js";
import {
	getMediaOwnership,
	type MediaActor,
} from "../../utils/media/media-access.js";
import type { ServiceFn } from "../../utils/services/types.js";
import recordRoutineEvent from "../agent/helpers/record-routine-event.js";
import * as localeServices from "../locales/index.js";
import checkFolderAccess from "../media-folders/checks/check-folder-access.js";
import clearProcessedImage from "../processed-images/clear-single.js";
import checkFileAdapters from "./checks/check-file-adapters.js";
import mediaAccessError from "./checks/media-access-error.js";
import claimAwaitingSync from "./helpers/claim-awaiting-sync.js";
import clearContentMediaSingleCache from "./helpers/clear-content-media-cache.js";
import deactivateCrop from "./helpers/deactivate-crop.js";
import deleteFilesAfterCommit from "./helpers/delete-files-after-commit.js";
import permanentlyDeleteMedia from "./helpers/permanently-delete-media.js";
import prepareMediaTranslations from "./helpers/prepare-media-translations.js";
import resolveAiGeneration from "./helpers/resolve-ai-generation.js";
import resolvePoster from "./helpers/resolve-poster.js";
import syncOwnedVisibility from "./helpers/sync-owned-visibility.js";
import { type MediaTextField, mediaTextFields } from "./helpers/text-fields.js";
import upsertCrop from "./helpers/upsert-crop.js";
import notifyChange from "./notify-change.js";
import syncMedia, { type SyncedMedia } from "./strategies/sync-media.js";

const updateSingle: ServiceFn<
	[
		{
			id: number;
			key?: string;
			fileName?: string;
			folderId?: number | null;
			public?: boolean;
			addToLibrary?: boolean;
			isDeleted?: boolean;
			origin?: MediaOrigin;
			aiGenerationRequestId?: string;
			title?: { localeCode: string | null; value: string | null }[];
			alt?: { localeCode: string | null; value: string | null }[];
			description?: { localeCode: string | null; value: string | null }[];
			summary?: { localeCode: string | null; value: string | null }[];
			transcript?: { localeCode: string | null; value: string | null }[];
			width?: number | null;
			height?: number | null;
			duration?: number | null;
			focalPoint?: { x: number; y: number } | null;
			blurHash?: string | null;
			averageColor?: string | null;
			base64?: string | null;
			isDark?: boolean | null;
			isLight?: boolean | null;
			posterId?: number | null;
			crop?: MediaCropInput | null;
			expectedSize?: number;
			validation?: { maxBytes?: number; mimeTypes?: readonly string[] };
			allowedType?: MediaType;
			actor: MediaActor;
			userId: number | null;
			agentRunId?: string;
		},
	],
	number
> = async (context, data) => {
	const Media = new MediaRepository(context.db);
	const MediaTranslations = new MediaTranslationsRepository(context.db);

	const folderAccessRes = await checkFolderAccess(context, {
		folderId: data.folderId,
	});
	if (folderAccessRes.error) return folderAccessRes;

	//* a replacement writes files before it saves, so it waits for any other change, such as a delete
	const lockRes = await Media.lockForUpdate({ id: data.id });
	if (lockRes.error) return lockRes;

	const mediaRes = await Media.selectSingleById({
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
	if (mediaRes.error) return mediaRes;

	if (mediaRes.data.relation_type === "crop") {
		return {
			error: {
				type: "basic",
				status: 404,
				code: "media_not_found",
				message: copy("server:core.media.not.found.message"),
			},
			data: undefined,
		};
	}

	const currentOwnership = getMediaOwnership(mediaRes.data);
	const accessError = mediaAccessError({
		actor: data.actor,
		ownership: currentOwnership,
		action: "update",
	});
	if (accessError) return { error: accessError, data: undefined };

	const ownership: MediaOwnership = data.addToLibrary
		? { type: "library" }
		: currentOwnership;

	//* people can't publish or file personal media without moving it to the library first
	if (
		data.actor.type === "user" &&
		ownership.type !== "library" &&
		(data.public === true ||
			(data.folderId !== undefined && data.folderId !== null))
	) {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.media.personal.library.required"),
			},
			data: undefined,
		};
	}

	if (data.crop && mediaRes.data.type !== "image") {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.media.errors.image.only"),
			},
			data: undefined,
		};
	}

	if (data.focalPoint !== undefined && mediaRes.data.type !== "image") {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					focalPoint: {
						code: "media_error",
						message: copy("server:core.media.errors.focal.point.image.only"),
					},
				},
			},
			data: undefined,
		};
	}

	if (data.posterId !== undefined && data.posterId !== null) {
		const posterRes = await resolvePoster(context, {
			posterId: data.posterId,
			parentId: data.id,
			ownership,
		});
		if (posterRes.error) return posterRes;
	}

	if (data.key !== undefined && data.fileName === undefined) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					file: {
						code: "media_error",
						message: copy("server:core.media.errors.missing.file.name"),
					},
				},
			},
			data: undefined,
		};
	}

	let updateObjectRes: SyncedMedia | undefined;

	const currentPublic = formatter.formatBoolean(mediaRes.data.public);

	//* a replacement keeps its own key, so the current file stays intact until the change is saved
	if (data.key !== undefined && data.fileName !== undefined) {
		const adaptersRes = await checkFileAdapters(context, {
			key: mediaRes.data.key,
			adapterKey: mediaRes.data.storage_adapter_key,
		});
		if (adaptersRes.error) return adaptersRes;

		const claimRes = await claimAwaitingSync(context, { key: data.key });
		if (claimRes.error) return claimRes;

		const updateRes = await syncMedia(context, {
			key: data.key,
			adapterKey: claimRes.data.adapterKey,
			fileName: data.fileName,
			replaces: { size: mediaRes.data.file_size, type: mediaRes.data.type },
			allowedType: data.allowedType,
			expectedSize: data.expectedSize,
			validation: data.validation,
		});
		if (updateRes.error) return updateRes;

		updateObjectRes = updateRes.data;
	}

	const finalType = updateObjectRes?.type ?? mediaRes.data.type;
	const hasDimensions = finalType === "image" || finalType === "video";
	const hasDuration = finalType === "video" || finalType === "audio";

	const adoption = await MediaTranslations.adoptUnassigned({
		localeCode: context.config.localization.defaultLocale,
		mediaId: data.id,
	});
	if (adoption.error) return adoption;

	const textFields: readonly MediaTextField[] = mediaTextFields[finalType];
	const translations = prepareMediaTranslations({
		defaultLocale: context.config.localization.defaultLocale,
		title: data.title,
		alt: textFields.includes("alt") ? data.alt : undefined,
		description: textFields.includes("description")
			? data.description
			: undefined,
		summary: textFields.includes("summary") ? data.summary : undefined,
		transcript: textFields.includes("transcript") ? data.transcript : undefined,
		mediaId: mediaRes.data.id,
	});

	//* unknown locales are refused here, rather than failing on the foreign key
	const localesRes = await localeServices.checks.checkLocalesExist(context, {
		localeCodes: translations.flatMap((translation) =>
			translation.locale_code === null ? [] : [translation.locale_code],
		),
	});
	if (localesRes.error) return localesRes;

	if (data.posterId != null && finalType !== "video") {
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.media.poster.video.only"),
			},
			data: undefined,
		};
	}
	if (data.focalPoint !== undefined && finalType !== "image") {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					focalPoint: {
						code: "media_error",
						message: copy("server:core.media.errors.focal.point.image.only"),
					},
				},
			},
			data: undefined,
		};
	}

	//* a new file or focal point makes the current variants stale
	const activeCrop = mediaRes.data.crop?.[0];

	const shouldClearProcessed =
		mediaRes.data.type === "image" &&
		(updateObjectRes !== undefined ||
			(data.focalPoint !== undefined && activeCrop === undefined));
	const shouldClearActiveCropProcessed =
		activeCrop !== undefined &&
		data.focalPoint !== undefined &&
		data.crop === undefined &&
		updateObjectRes === undefined;

	const aiGenerationRes = await resolveAiGeneration(context, {
		origin: data.origin,
		aiGenerationRequestId: data.aiGenerationRequestId,
	});
	if (aiGenerationRes.error) return aiGenerationRes;

	const focalPoint = updateObjectRes
		? (data.focalPoint ?? null)
		: data.focalPoint;
	const preserveOriginalFocalPoint =
		activeCrop !== undefined && updateObjectRes === undefined;

	const updateData: Partial<Update<LucidMedia>> = {
		key: updateObjectRes?.key,
		e_tag: updateObjectRes?.etag,
		status: updateObjectRes?.status,
		storage_adapter_key: updateObjectRes?.storageAdapterKey,
		storage_adapter_data: updateObjectRes?.storageAdapterData,
		origin: data.origin,
		ai_generation_id: aiGenerationRes.data,
		type: updateObjectRes?.type,
		mime_type: updateObjectRes?.mimeType,
		file_extension: updateObjectRes?.extension,
		file_name: data.fileName,
		file_size: updateObjectRes?.size,
		width: !hasDimensions
			? null
			: updateObjectRes
				? (updateObjectRes.width ?? data.width ?? null)
				: data.width,
		height: !hasDimensions
			? null
			: updateObjectRes
				? (updateObjectRes.height ?? data.height ?? null)
				: data.height,
		duration: !hasDuration
			? null
			: updateObjectRes
				? (updateObjectRes.duration ?? data.duration ?? null)
				: data.duration,
		focal_x:
			finalType !== "image"
				? null
				: preserveOriginalFocalPoint || focalPoint === undefined
					? undefined
					: focalPoint === null
						? null
						: Math.round(focalPoint.x * 10000),
		focal_y:
			finalType !== "image"
				? null
				: preserveOriginalFocalPoint || focalPoint === undefined
					? undefined
					: focalPoint === null
						? null
						: Math.round(focalPoint.y * 10000),
		blur_hash: updateObjectRes ? (data.blurHash ?? null) : data.blurHash,
		average_color: updateObjectRes
			? (data.averageColor ?? null)
			: data.averageColor,
		base64:
			finalType !== "image"
				? null
				: updateObjectRes
					? (data.base64 ?? null)
					: data.base64,
		is_dark: updateObjectRes ? (data.isDark ?? null) : data.isDark,
		is_light: updateObjectRes ? (data.isLight ?? null) : data.isLight,
		hdr: updateObjectRes?.hdr,
		folder_id: data.folderId,
		public: data.public,
		owner_user_id: data.addToLibrary ? null : undefined,
		is_deleted: data.isDeleted,
		deleted_at: data.isDeleted
			? new Date().toISOString()
			: data.isDeleted === false
				? null
				: undefined,
		deleted_by: data.isDeleted
			? data.userId
			: data.isDeleted === false
				? null
				: undefined,
		updated_at: new Date().toISOString(),
		updated_by: data.userId,
		updated_by_run_id: data.agentRunId ?? null,
		stored_at: updateObjectRes ? new Date().toISOString() : undefined,
		stored_by: updateObjectRes ? data.userId : undefined,
		status_checked_at: updateObjectRes ? null : undefined,
	};

	//* variants are cleared under the current key first, as saving a new key carries them over to it
	if (shouldClearProcessed) {
		const clearProcessedRes = await clearProcessedImage(context, {
			id: mediaRes.data.id,
			key: mediaRes.data.key,
		});
		if (clearProcessedRes.error) return clearProcessedRes;
	}
	if (shouldClearActiveCropProcessed) {
		const clearActiveCropProcessedRes = await clearProcessedImage(context, {
			key: activeCrop.key,
		});
		if (clearActiveCropProcessedRes.error) return clearActiveCropProcessedRes;
	}

	const [mediaUpdateRes, mediaTranslationsRes, cropFocalRes] =
		await Promise.all([
			Media.updateSingle({
				where: [
					{
						key: "id",
						operator: "=",
						value: data.id,
					},
				],
				data: updateData,
				returning: ["id"],
				validation: {
					enabled: true,
				},
			}),
			Promise.all(
				translations.map((translation) =>
					MediaTranslations.upsertSingle({
						data: translation,
						returning: ["id"],
						validation: { enabled: true },
					}),
				),
			),
			shouldClearActiveCropProcessed
				? Media.updateSingle({
						where: [{ key: "id", operator: "=", value: activeCrop.id }],
						data: {
							focal_x:
								data.focalPoint === null
									? null
									: Math.round((data.focalPoint?.x ?? 0) * 10000),
							focal_y:
								data.focalPoint === null
									? null
									: Math.round((data.focalPoint?.y ?? 0) * 10000),
							updated_at: new Date().toISOString(),
							updated_by: data.userId,
						},
						returning: ["id"],
					})
				: Promise.resolve({ error: undefined, data: undefined }),
		]);
	if (mediaUpdateRes.error) return mediaUpdateRes;
	const failedTranslation = mediaTranslationsRes.find((result) => result.error);
	if (failedTranslation?.error) return failedTranslation;
	if (cropFocalRes.error) return cropFocalRes;

	const actor = getActor(data);
	const currentPosterId = mediaRes.data.poster?.[0]?.id ?? null;
	const posterWasRemoved =
		data.posterId !== undefined &&
		currentPosterId !== null &&
		data.posterId !== currentPosterId;

	if (posterWasRemoved && currentPosterId !== null) {
		const deletePosterRes = await permanentlyDeleteMedia(context, {
			id: currentPosterId,
			invalidateCache: false,
			actor,
		});
		if (deletePosterRes.error) return deletePosterRes;
	}

	if (data.posterId !== undefined && data.posterId !== null) {
		const hidePosterRes = await Media.updateSingle({
			where: [{ key: "id", operator: "=", value: data.posterId }],
			data: {
				folder_id: null,
				parent_media_id: mediaRes.data.id,
				relation_type: "poster",
				updated_at: new Date().toISOString(),
				updated_by: data.userId,
			},
			validation: {
				enabled: true,
			},
		});
		if (hidePosterRes.error) return hidePosterRes;
	}

	const shouldDeactivateCrop =
		data.crop === null ||
		(updateObjectRes !== undefined && data.crop === undefined);
	if (shouldDeactivateCrop) {
		const deactivateRes = await deactivateCrop(context, {
			parentId: mediaRes.data.id,
			userId: data.userId,
		});
		if (deactivateRes.error) return deactivateRes;
	}

	if (data.crop) {
		const cropRes = await upsertCrop(context, {
			parent: {
				id: mediaRes.data.id,
				key: updateObjectRes?.key ?? mediaRes.data.key,
				type: finalType,
				origin: data.origin ?? mediaRes.data.origin,
				public: data.public ?? mediaRes.data.public,
				owner_user_id: ownership.type === "user" ? ownership.userId : null,
				is_system: ownership.type === "system",
				relation_type: mediaRes.data.relation_type,
			},
			crop: data.crop,
			userId: data.userId,
		});
		if (cropRes.error) return cropRes;
	}

	const visibilityRes = await syncOwnedVisibility(context, {
		parentId: mediaRes.data.id,
		public: data.public ?? currentPublic,
		ownerUserId: ownership.type === "user" ? ownership.userId : null,
		isSystem: ownership.type === "system",
		userId: data.userId,
		agentRunId: data.agentRunId,
	});
	if (visibilityRes.error) return visibilityRes;

	//* the replaced file has a key of its own, so it goes once the new one is saved
	if (updateObjectRes !== undefined) {
		await deleteFilesAfterCommit(context, [
			{
				key: mediaRes.data.key,
				adapterKey: mediaRes.data.storage_adapter_key,
			},
		]);
	}

	await Promise.all([
		clearContentMediaSingleCache(context, data.id),
		invalidateHttpCacheTags(context, [cacheKeys.http.tags.contentMedia]),
	]);

	const hookRes = await executeHooks(
		context,
		{
			service: "media",
			event: "afterUpdate",
			config: context.config,
		},
		{
			meta: { actor },
			data: {
				id: mediaUpdateRes.data.id,
			},
		},
	);
	if (hookRes.error) return hookRes;

	if (data.posterId !== undefined && data.posterId !== null) {
		const changedPoster = await notifyChange(context, {
			ids: [data.posterId],
			change: { type: "updated" },
			actor,
		});
		if (changedPoster.error) return changedPoster;
	}

	const changed = await notifyChange(context, {
		ids: [data.id],
		change:
			data.isDeleted === undefined ||
			data.isDeleted === formatter.formatBoolean(mediaRes.data.is_deleted)
				? { type: "updated" }
				: data.isDeleted
					? { type: "deleted", permanent: false }
					: { type: "restored" },
		actor,
	});
	if (changed.error) return changed;

	//* a poster or crop shows inside the media it belongs to, so what references that media changes too
	if (mediaRes.data.parent_media_id !== null) {
		const changedParent = await notifyChange(context, {
			ids: [mediaRes.data.parent_media_id],
			change: { type: "updated" },
			actor,
		});
		if (changedParent.error) return changedParent;
	}

	//* Entering the library counts as creation; only undeleted library media queues routine events.
	const deletedNow =
		data.isDeleted ?? formatter.formatBoolean(mediaRes.data.is_deleted);
	if (ownership.type === "library" && !deletedNow) {
		const added = currentOwnership.type !== "library";
		const recorded = await recordRoutineEvent(context, {
			event: added ? "media:created" : "media:updated",
			subjects: [{ type: "media", mediaId: data.id }],
			facts: {
				mediaType: finalType,
				fields: updateObjectRes ? ["file"] : [],
			},
			agentRunId: data.agentRunId,
		});
		if (recorded.error) return recorded;
	}

	return {
		error: undefined,
		data: mediaUpdateRes.data.id,
	};
};

export default updateSingle;
