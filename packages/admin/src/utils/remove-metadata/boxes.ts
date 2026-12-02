import { latin1, toView } from "./bytes";
import type { ReadBytes } from "./types";

/** An ISO base media box, called an atom in QuickTime. */
export type Box = {
	type: string;
	/** Offset of the box header. */
	offset: number;
	/** Offset of the box payload. */
	start: number;
	end: number;
};

/** Maximum boxes to scan at each level. */
const MAX_FILE_BOXES = 64;

/** Reads a box header within `end`. A zero size extends to `end`. */
const readBox = (bytes: Uint8Array, offset: number, end: number) => {
	if (offset + 8 > bytes.length) return null;

	const view = toView(bytes);
	const compactSize = view.getUint32(offset);
	//* a size of 1 means a 64-bit size follows the type
	const headerSize = compactSize === 1 ? 16 : 8;
	if (offset + headerSize > bytes.length) return null;

	const size =
		compactSize === 1
			? Number(view.getBigUint64(offset + 8))
			: compactSize === 0
				? end - offset
				: compactSize;
	if (size < headerSize || !Number.isFinite(size)) return null;

	return {
		type: latin1.decode(bytes.subarray(offset + 4, offset + 8)),
		headerSize,
		size,
	};
};

/** Reads complete boxes from an in-memory range. */
export const readBoxes = (
	bytes: Uint8Array,
	start: number,
	end: number,
): Box[] => {
	const boxes: Box[] = [];
	let offset = start;
	while (offset + 8 <= end) {
		const box = readBox(bytes, offset, end);
		if (!box || offset + box.size > end) break;

		boxes.push({
			type: box.type,
			offset,
			start: offset + box.headerSize,
			end: offset + box.size,
		});
		offset += box.size;
	}

	return boxes;
};

/** Reads box headers without loading their payloads. */
export const readFileBoxes = async (
	read: ReadBytes,
	start: number,
	end = Number.POSITIVE_INFINITY,
): Promise<Box[]> => {
	const boxes: Box[] = [];
	let offset = start;
	while (offset < end && boxes.length < MAX_FILE_BOXES) {
		const box = readBox(await read(offset, 16), 0, end - offset);
		if (!box) break;

		boxes.push({
			type: box.type,
			offset,
			start: offset + box.headerSize,
			end: offset + box.size,
		});
		offset += box.size;
	}

	return boxes;
};
