import constants from "../../constants/constants.js";
import type { MediaTransformationOptions } from "../../libs/media-delivery/types.js";
import getKeyVisibility from "./get-key-visibility.js";
import { getMediaKeyParts } from "./media-key-parts.js";
import normalizeMediaKey from "./normalize-media-key.js";

/**
 * Generates a unique key for processed images based on the media key, its options, focal point and
 * visibility, so a focal point change gives new keys. Looks like:
 * private/processed/def456-image-w400-p2500x7500-fwebp
 */
const generateProcessKey = (data: {
	key: string;
	options: MediaTransformationOptions;
	focalPoint?: { x: number; y: number } | null;
	extension?: string | null;
}) => {
	const normalizedKey = normalizeMediaKey(data.key);
	const visibility = getKeyVisibility(normalizedKey);
	const keyParts = getMediaKeyParts(normalizedKey);
	const keyIdentity =
		keyParts.identityIndex === -1
			? normalizedKey
			: keyParts.parts.slice(keyParts.identityIndex).join("/");
	const prefix =
		keyParts.contentIndex === -1
			? visibility
			: keyParts.parts.slice(0, keyParts.contentIndex).join("/");

	const suffixes: string[] = [];
	if (data.options.width) suffixes.push(`w${data.options.width}`);
	if (data.options.height) suffixes.push(`h${data.options.height}`);
	if (data.options.quality) suffixes.push(`q${data.options.quality}`);
	if (data.options.fit && data.options.fit !== "cover") {
		suffixes.push(`fit${data.options.fit}`);
	}
	if (data.options.rotate) suffixes.push(`r${data.options.rotate}`);
	if (data.focalPoint) {
		suffixes.push(
			`p${Math.round(data.focalPoint.x * 10000)}x${Math.round(data.focalPoint.y * 10000)}`,
		);
	}

	const suffix = suffixes.length > 0 ? `-${suffixes.join("-")}` : "";
	const finalFormat = data.options.format ?? data.extension ?? "bin";

	return `${prefix}/${constants.media.processedKey}/${keyIdentity}${suffix}-f${finalFormat}`;
};

export default generateProcessKey;
