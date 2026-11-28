import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/bunny-stream";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};

/** The storage adapter key saved with every video this plugin stores. */
export const ADAPTER_KEY = "bunny-stream";

export const API_URL = "https://video.bunnycdn.com";
export const TUS_ENDPOINT = `${API_URL}/tusupload`;
export const WEBHOOK_PATH = "/api/v1/bunny-stream/webhook";

/** Meta tags that keep what Lucid knew at upload, as Bunny only reports the encoded storage size. */
export const META_TAGS = {
	size: "lucid-size",
	mimeType: "lucid-mime-type",
} as const;

/** How long an upload may take, which signs its TUS requests and expires its session. */
export const UPLOAD_EXPIRY_SECONDS = 24 * 60 * 60;
/** How long a signed playback URL works, which covers a long viewing session. */
export const SIGNED_URL_SECONDS = 6 * 60 * 60;
/** Bunny makes MP4 fallbacks up to this height. */
export const MAX_MP4_HEIGHT = 1080;

/** Bunny Stream's API video statuses that Lucid acts on. The webhook's numbers differ. */
export const VIDEO_STATUS = {
	created: 0,
	finished: 4,
	encodeFailed: 5,
	uploadFailed: 6,
	playlistReady: 8,
} as const;

/** Names of a video's files in Lucid's `/cdn` URLs, which the redirect answers. MP4s add their height. */
export const SOURCE_NAMES = {
	hls: "hls",
	mp4: "mp4-",
} as const;
