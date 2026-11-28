import crypto from "node:crypto";
import { SIGNED_URL_SECONDS } from "../constants.js";

const toBase64Url = (digest: Buffer) =>
	digest
		.toString("base64")
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");

/**
 * Signs a CDN URL with Bunny's advanced token authentication. A directory token covers every file
 * under the path's folder, so an HLS playlist's segments play with the playlist's token.
 */
const signUrl = (props: {
	hostname: string;
	path: string;
	key: string;
	directory?: boolean;
	/** Unix seconds. Defaults to SIGNED_URL_SECONDS from now. */
	expires?: number;
}) => {
	const expires = String(
		props.expires ?? Math.floor(Date.now() / 1000) + SIGNED_URL_SECONDS,
	);
	const tokenPath = props.directory
		? props.path.slice(0, props.path.lastIndexOf("/") + 1)
		: undefined;

	const hmac = crypto.createHmac("sha256", props.key);
	hmac.update(tokenPath ?? props.path);
	hmac.update(expires);
	hmac.update(tokenPath ? `token_path=${tokenPath}` : "");
	const token = `HS256-${toBase64Url(hmac.digest())}`;

	if (tokenPath) {
		return `https://${props.hostname}/bcdn_token=${token}&token_path=${encodeURIComponent(tokenPath)}&expires=${expires}${props.path}`;
	}
	return `https://${props.hostname}${props.path}?token=${token}&expires=${expires}`;
};

export default signUrl;
