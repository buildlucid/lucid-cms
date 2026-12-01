import readBody from "../../../libs/media-storage/read-body.js";
import type { ResolvedMediaStorageAdapter } from "../../../libs/media-storage/types.js";
import type { ServiceContext } from "../../../utils/services/types.js";

const MIME_SNIFF_BYTES = 8192;

const detectSvgMimeType = (buffer: Uint8Array) => {
	const snippet = new TextDecoder().decode(buffer);

	return /<svg[\s>]/i.test(snippet) ? "image/svg+xml" : null;
};

/**
 * Sniffs the uploaded object body instead of trusting storage metadata alone.
 * This is mainly used when validating replacement uploads so media type checks
 * can't be bypassed just by spoofing the uploaded content type.
 */
const detectStreamMimeType = async (
	context: ServiceContext,
	streamMedia: ResolvedMediaStorageAdapter["stream"],
	key: string,
) => {
	const streamRes = await streamMedia(context, {
		key,
		range: {
			start: 0,
			end: MIME_SNIFF_BYTES - 1,
		},
	});
	if (streamRes.error) return null;

	const chunk = await readBody(streamRes.data.body);
	if (chunk.length === 0) return null;

	const fileType = await import("file-type");
	const detected = await fileType.fileTypeFromBuffer(chunk);

	return detected?.mime ?? detectSvgMimeType(chunk);
};

export default detectStreamMimeType;
