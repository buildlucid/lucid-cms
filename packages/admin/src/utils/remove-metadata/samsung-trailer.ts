import { startsWith, toView } from "./bytes";
import type { ReadBytes } from "./types";

/** Maximum supported Samsung trailer index size. */
const MAX_INDEX_BYTES = 64 * 1024;

/** Samsung trailer block type and payload bounds. */
export type SamsungBlock = { type: number; start: number; end: number };

/**
 * Reads Samsung trailer blocks using the ExifTool layout. The footer ends with the index length and
 * `SEFT`. Block offsets are relative to the index start.
 */
export const readSamsungTrailer = async (
	read: ReadBytes,
	size: number,
): Promise<SamsungBlock[]> => {
	if (size < 8) return [];

	const footer = await read(size - 8, 8);
	if (!startsWith(footer, "SEFT", 4)) return [];

	const length = toView(footer).getUint32(0, true);
	const index = size - 8 - length;
	if (length < 12 || length > MAX_INDEX_BYTES || index < 0) return [];

	const bytes = await read(index, length);
	if (!startsWith(bytes, "SEFH")) return [];

	//* "SEFH", a version and a count, then 12-byte entries: a block type after 2 zero bytes, how
	//* far before the index the block starts, and its size
	const view = toView(bytes);
	const count = Math.min(
		view.getUint32(8, true),
		Math.floor((bytes.length - 12) / 12),
	);
	const blocks: SamsungBlock[] = [];
	for (let item = 0; item < count; item++) {
		const entry = 12 + item * 12;
		const block = index - view.getUint32(entry + 4, true);
		const end = block + view.getUint32(entry + 8, true);
		if (block < 0 || end - block < 8 || end > index) break;

		//* the entry's first 4 bytes again and the name's length, then the name and the data
		const start = block + 8 + toView(await read(block, 8)).getUint32(4, true);
		if (start > end) break;

		blocks.push({ type: view.getUint16(entry + 2, true), start, end });
	}

	return blocks;
};
