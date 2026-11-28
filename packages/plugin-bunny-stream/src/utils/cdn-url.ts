import type { PluginOptions } from "../types.js";
import signUrl from "./sign-url.js";

/** Builds a signed library CDN URL. A directory token also covers the files beside it, such as HLS segments. */
const cdnUrl = (
	options: Pick<PluginOptions, "cdnHostname" | "tokenAuthKey">,
	path: string,
	sign: { directory?: boolean } = {},
) =>
	signUrl({
		hostname: options.cdnHostname,
		path,
		key: options.tokenAuthKey,
		directory: sign.directory,
	});

export default cdnUrl;
