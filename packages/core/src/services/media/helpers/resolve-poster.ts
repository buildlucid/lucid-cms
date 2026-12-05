import formatter from "../../../libs/formatters/index.js";
import { copy } from "../../../libs/i18n/index.js";
import {
	DocumentReferencesRepository,
	MediaRepository,
	UsersRepository,
} from "../../../libs/repositories/index.js";
import type { MediaOwnership } from "../../../types/response.js";
import { getMediaOwnership } from "../../../utils/media/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";

const isSameOwnership = (a: MediaOwnership, b: MediaOwnership) =>
	a.type === "user"
		? b.type === "user" && a.userId === b.userId
		: a.type === b.type;

/** Posters take their video's ownership, so only library media or media that already shares it can become one. */
const canAdoptPoster = (poster: MediaOwnership, parent: MediaOwnership) =>
	poster.type === "library" || isSameOwnership(poster, parent);

const resolvePoster: ServiceFn<
	[
		{
			posterId: number;
			parentId?: number;
			ownership: MediaOwnership;
		},
	],
	{
		id: number;
	}
> = async (context, data) => {
	if (data.parentId !== undefined && data.posterId === data.parentId) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					posterId: {
						code: "media_error",
						message: copy("server:core.media.poster.cannot.reference.self"),
					},
				},
			},
			data: undefined,
		};
	}

	const Media = new MediaRepository(context.db);

	const posterRes = await Media.selectSingleById({
		id: data.posterId,
		includeOwned: data.parentId !== undefined,
		validation: {
			enabled: true,
			defaultError: {
				message: copy("server:core.media.poster.not.found"),
				status: 404,
			},
		},
	});
	if (posterRes.error) return posterRes;
	if (
		(posterRes.data.parent_media_id !== null &&
			!(
				posterRes.data.relation_type === "poster" &&
				posterRes.data.parent_media_id === data.parentId
			)) ||
		!canAdoptPoster(getMediaOwnership(posterRes.data), data.ownership)
	) {
		return {
			error: {
				type: "basic",
				status: 404,
				message: copy("server:core.media.poster.not.found"),
			},
			data: undefined,
		};
	}

	if (posterRes.data.type !== "image") {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					posterId: {
						code: "media_error",
						message: copy("server:core.media.poster.must.be.image"),
					},
				},
			},
			data: undefined,
		};
	}

	if (formatter.formatBoolean(posterRes.data.is_deleted)) {
		return {
			error: {
				type: "basic",
				status: 400,
				errors: {
					posterId: {
						code: "media_error",
						message: copy("server:core.media.poster.not.found"),
					},
				},
			},
			data: undefined,
		};
	}

	//* Reject images used elsewhere because posters leave the library and are deleted with their video.
	if (posterRes.data.parent_media_id === null) {
		const DocumentReferences = new DocumentReferencesRepository(context.db);
		const Users = new UsersRepository(context.db);
		const [dependantsRes, usersRes] = await Promise.all([
			DocumentReferences.selectDependants({
				resource: "media",
				table: "lucid_media",
				ids: [posterRes.data.id],
			}),
			Users.selectProfilePictureUserIds({ mediaIds: [posterRes.data.id] }),
		]);
		if (dependantsRes.error) return dependantsRes;
		if (usersRes.error) return usersRes;

		if (dependantsRes.data.length > 0 || usersRes.data.length > 0) {
			return {
				error: {
					type: "basic",
					status: 400,
					errors: {
						posterId: {
							code: "media_error",
							message: copy("server:core.media.poster.in.use"),
						},
					},
				},
				data: undefined,
			};
		}
	}

	return {
		error: undefined,
		data: {
			id: posterRes.data.id,
		},
	};
};

export default resolvePoster;
