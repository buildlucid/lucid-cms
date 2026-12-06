import constants from "../../constants/constants.js";
import formatMediaPath from "./format-media-path.js";

/**
 * Creates the URL a media item is served at. `/cdn` only reads the uid, so links keep working when
 * the file is replaced, and the name after it follows the current file.
 */
const createMediaUrl = (props: {
	uid: string;
	/** Base URL the CDN path is added to, such as Lucid's or the CDN's in front of it. */
	url: string;
	fileName?: string | null;
	extension?: string | null;
	query?: Record<string, string | undefined>;
}) => {
	const url = new URL(
		`${props.url}${constants.paths.cdn}/${formatMediaPath({
			uid: props.uid,
			fileName: props.fileName,
			extension: props.extension,
		})}`,
	);

	for (const [key, value] of Object.entries(props.query ?? {})) {
		if (!value) continue;
		url.searchParams.set(key, value);
	}

	return url.toString();
};

export default createMediaUrl;
