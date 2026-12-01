import type { MediaHdr } from "../../types/response.js";
import hdrFromTransfer from "./hdr-from-transfer.js";
import readFromHead from "./read-from-head.js";
import type { ReadBytes } from "./types.js";

/** Read limit for finding `cICP` before the image data. */
const HEAD_BYTES = 64 * 1024;
/** Maximum chunks to scan for `cICP`. */
const MAX_CHUNKS = 64;
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const latin1 = new TextDecoder("latin1");

/** Finds PQ and HLG PNGs from their `cICP` chunk's transfer characteristic. */
const detectPngHdr = async (read: ReadBytes): Promise<MediaHdr | null> => {
	const readAt = await readFromHead(read, HEAD_BYTES);
	const signature = await readAt(0, SIGNATURE.length);
	if (!SIGNATURE.every((byte, index) => signature[index] === byte)) {
		return null;
	}

	let offset = SIGNATURE.length;
	for (let index = 0; index < MAX_CHUNKS; index++) {
		//* length and type, then for cICP its colour primaries and transfer characteristic
		const chunk = await readAt(offset, 10);
		if (chunk.length < 8) return null;

		const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
		const type = latin1.decode(chunk.subarray(4, 8));
		if (type === "IDAT" || type === "IEND") return null;
		if (type === "cICP") {
			return chunk.length === 10 ? hdrFromTransfer(view.getUint8(9)) : null;
		}

		//* length, type, data and CRC
		offset += 12 + view.getUint32(0);
	}

	return null;
};

export default detectPngHdr;
