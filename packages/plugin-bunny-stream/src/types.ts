export type PluginOptions = {
	/** The video library's ID, from its API page. */
	libraryId: string;
	/** The video library's API key, from its API page. */
	apiKey: string;
	/** The library's CDN hostname from its API page, such as `vz-abc123-456.b-cdn.net`. */
	cdnHostname: string;
	/**
	 * Verifies requests to /api/v1/bunny-stream/webhook. Lucid polls processing videos
	 * every 5 minutes if the webhook is unavailable.
	 */
	readOnlyApiKey?: string;
	/**
	 * The pull zone's URL token authentication key. Signed URLs work until they expire.
	 * The key on the library's Security page is for Bunny's embed player.
	 */
	tokenAuthKey: string;
	/**
	 * Set when the library exposes originals. Share links require originals.
	 * Downloads and exports can fall back to the largest MP4.
	 */
	originals?: boolean;
};

/** The fields Lucid reads from a Bunny Stream video. */
export type BunnyVideo = {
	guid: string;
	status: number;
	width: number;
	height: number;
	length: number;
	storageSize: number;
	availableResolutions?: string | null;
	hasMP4Fallback?: boolean;
	hasOriginal?: boolean;
	metaTags: Array<{ property: string | null; value: string | null }> | null;
};

/** What Lucid keeps about a video's files, so URLs can be built without asking Bunny. */
export type VideoFiles = {
	/** Encoded heights, such as 720 for `720p`. */
	resolutions: number[];
	mp4: boolean;
	original: boolean;
};
