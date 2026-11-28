import constants from "../../constants/constants.js";
import type { MediaTransformationOptions } from "../../libs/media-delivery/types.js";

/**
 * Builds a variant key from the source, options and focal point, such as
 * processed/def456/w400-p2500x7500-fwebp. Encoding the source as one segment
 * keeps a key containing slashes from matching another source's variants.
 */
const generateProcessKey = (data: {
	key: string;
	options: MediaTransformationOptions;
	focalPoint?: { x: number; y: number } | null;
	extension?: string | null;
}) => {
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

	suffixes.push(`f${data.options.format ?? data.extension ?? "bin"}`);

	return `${constants.media.processedKey}/${encodeURIComponent(data.key)}/${suffixes.join("-")}`;
};

export default generateProcessKey;
