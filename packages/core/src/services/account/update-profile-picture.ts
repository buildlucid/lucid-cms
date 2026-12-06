import { copy } from "../../libs/i18n/index.js";
import { UsersRepository } from "../../libs/repositories/index.js";
import type { MediaCropInput, MediaOrigin } from "../../types/response.js";
import type { ServiceFn } from "../../utils/services/types.js";
import notifyDependants from "../document-references/notify-dependants.js";
import createMedia from "../media/create-single.js";
import updateMedia from "../media/update-single.js";
import ownedProfilePicture from "./helpers/owned-profile-picture.js";

const updateProfilePicture: ServiceFn<
	[
		{
			targetUserId: number;
			actorUserId: number;
			allowSelf?: boolean;
			key?: string;
			fileName?: string;
			width?: number;
			height?: number;
			focalPoint?: {
				x: number;
				y: number;
			} | null;
			blurHash?: string;
			averageColor?: string;
			base64?: string | null;
			isDark?: boolean;
			isLight?: boolean;
			origin?: MediaOrigin;
			aiGenerationRequestId?: string;
			title?: {
				localeCode: string | null;
				value: string | null;
			}[];
			alt?: {
				localeCode: string | null;
				value: string | null;
			}[];
			crop?: MediaCropInput | null;
		},
	],
	undefined
> = async (context, data) => {
	const Users = new UsersRepository(context.db);

	if (data.allowSelf !== true && data.actorUserId === data.targetUserId) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.users.self.update.denied"),
				status: 400,
			},
			data: undefined,
		};
	}

	const userRes = await Users.selectSingle({
		select: ["profile_picture_media_id"],
		where: [
			{
				key: "id",
				operator: "=",
				value: data.targetUserId,
			},
			{
				key: "is_deleted",
				operator: "=",
				value: context.config.db.getDefault("boolean", "false"),
			},
		],
		validation: {
			enabled: true,
			defaultError: {
				message:
					data.allowSelf === true
						? copy("server:core.account.not.found.message")
						: copy("server:core.user.not.found.message"),
				status: 404,
			},
		},
	});
	if (userRes.error) return userRes;

	//* a picture moved to the media library stays there, so a new one is created instead
	const existingRes = await ownedProfilePicture(context, {
		mediaId: userRes.data.profile_picture_media_id,
		userId: data.targetUserId,
	});
	if (existingRes.error) return existingRes;

	const existingProfilePictureId = existingRes.data;
	if (existingProfilePictureId !== null) {
		const updateMediaRes = await updateMedia(context, {
			id: existingProfilePictureId,
			key: data.key,
			fileName: data.fileName,
			public: true,
			folderId: null,
			title: data.title,
			alt: data.alt,
			width: data.width,
			height: data.height,
			focalPoint: data.focalPoint,
			blurHash: data.blurHash,
			averageColor: data.averageColor,
			base64: data.base64,
			isDark: data.isDark,
			isLight: data.isLight,
			origin: data.origin ?? (data.key !== undefined ? "human" : undefined),
			aiGenerationRequestId: data.aiGenerationRequestId,
			crop: data.crop,
			allowedType: "image",
			actor: { type: "internal" },
			userId: data.actorUserId,
		});
		if (updateMediaRes.error) return updateMediaRes;

		const updateUserRes = await Users.updateSingle({
			data: {
				updated_at: new Date().toISOString(),
			},
			where: [
				{
					key: "id",
					operator: "=",
					value: data.targetUserId,
				},
			],
			returning: ["id"],
			validation: {
				enabled: true,
			},
		});
		if (updateUserRes.error) return updateUserRes;

		const references = await notifyDependants(context, {
			resource: "users",
			table: "lucid_users",
			ids: [data.targetUserId],
			actor: { type: "user", userId: data.actorUserId },
		});
		if (references.error) return references;

		return {
			error: undefined,
			data: undefined,
		};
	}

	if (data.key === undefined || data.fileName === undefined) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					profilePicture: {
						code: "media_error",
						message: copy("server:core.profile.picture.required"),
					},
				},
			},
			data: undefined,
		};
	}

	const createMediaRes = await createMedia(context, {
		key: data.key,
		fileName: data.fileName,
		width: data.width,
		height: data.height,
		focalPoint: data.focalPoint ?? undefined,
		blurHash: data.blurHash,
		averageColor: data.averageColor,
		base64: data.base64,
		isDark: data.isDark,
		isLight: data.isLight,
		origin: data.origin ?? "human",
		aiGenerationRequestId: data.aiGenerationRequestId,
		title: data.title || [],
		alt: data.alt || [],
		folderId: null,
		ownerUserId: data.targetUserId,
		crop: data.crop ?? undefined,
		allowedType: "image",
		actor: { type: "internal" },
		userId: data.actorUserId,
	});
	if (createMediaRes.error) return createMediaRes;

	const updateUserRes = await Users.updateSingle({
		data: {
			profile_picture_media_id: createMediaRes.data.id,
			updated_at: new Date().toISOString(),
		},
		where: [
			{
				key: "id",
				operator: "=",
				value: data.targetUserId,
			},
		],
		returning: ["id"],
		validation: {
			enabled: true,
		},
	});
	if (updateUserRes.error) return updateUserRes;

	const references = await notifyDependants(context, {
		resource: "users",
		table: "lucid_users",
		ids: [data.targetUserId],
		actor: { type: "user", userId: data.actorUserId },
	});
	if (references.error) return references;

	return {
		error: undefined,
		data: undefined,
	};
};

export default updateProfilePicture;
