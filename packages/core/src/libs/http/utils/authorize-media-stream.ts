import type { LucidAuth, LucidHonoContext } from "../../../types/hono.js";
import { LucidError } from "../../../utils/errors/index.js";
import {
	canAccessMedia,
	canBrowseMedia,
	getMediaOwnership,
} from "../../../utils/media/index.js";
import formatter from "../../formatters/index.js";
import { toDeliveryFile } from "../../formatters/media.js";
import type { MediaDeliveryFile } from "../../media-delivery/types.js";
import { MediaRepository } from "../../repositories/index.js";
import { authenticationCheck } from "../middleware/authenticate.js";

type AuthorizedMediaStream = {
	file: MediaDeliveryFile;
	/** The owning media item used for access checks, such as a poster's video. */
	mediaIds: number[];
};

/**
 * Resolves a media UID for CDN access. Public media is open; private media requires admin
 * authentication, with ownership or `media:read-all` for personal and system media. Binned media
 * requires library access. Returns null when inaccessible.
 */
const authorizeMediaStream = async (
	c: LucidHonoContext,
	uid: string,
): Promise<AuthorizedMediaStream | null> => {
	const Media = new MediaRepository(c.get("db"));
	const mediaRes = await Media.selectSingleStreamAccessByUid({ uid });
	if (mediaRes.error) throw new LucidError(mediaRes.error);

	const media = mediaRes.data;
	if (!media) return null;

	//* crops and posters follow the library item they belong to, which the joins find first
	const inBin = formatter.formatBoolean(
		media.grandparent_is_deleted ?? media.parent_is_deleted ?? media.is_deleted,
	);
	const file = toDeliveryFile(media, { binned: inBin });
	const mediaIds = [
		media.id,
		media.parent_media_id,
		media.grandparent_media_id,
	].filter((id) => id !== null);
	if (file.public) return { file, mediaIds };

	await authenticationCheck(c, { soft: inBin });
	const auth: LucidAuth | undefined = c.get("auth");
	if (!auth) return null;

	const actor = { type: "user", user: auth } as const;
	const ownership = getMediaOwnership(media);
	const allowed =
		canAccessMedia({ actor, ownership, action: "read" }) &&
		(!inBin || canBrowseMedia({ actor, ownership }));
	if (!allowed) return null;

	return { file, mediaIds };
};

export default authorizeMediaStream;
