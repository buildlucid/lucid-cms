import detectHdr from "../../../libs/media-hdr/detect-hdr.js";
import readBody from "../../../libs/media-storage/read-body.js";
import type { ResolvedMediaStorageAdapter } from "../../../libs/media-storage/types.js";
import type { MediaHdr } from "../../../types/response.js";
import type { ServiceContext } from "../../../utils/services/types.js";

/**
 * Detects HDR with ranged metadata reads. Read and parse failures return null.
 */
const detectStreamHdr = async (
	context: ServiceContext,
	streamMedia: ResolvedMediaStorageAdapter["stream"],
	props: { key: string; mimeType: string },
): Promise<MediaHdr | null> => {
	try {
		return await detectHdr({
			mimeType: props.mimeType,
			read: async (start, length) => {
				const streamRes = await streamMedia(context, {
					key: props.key,
					range: { start, end: start + length - 1 },
				});
				if (streamRes.error) return new Uint8Array();

				const bytes = await readBody(streamRes.data.body);
				//* Slice locally when storage returns the whole file.
				return streamRes.data.range || streamRes.data.isPartialContent
					? bytes
					: bytes.subarray(start, start + length);
			},
		});
	} catch {
		return null;
	}
};

export default detectStreamHdr;
