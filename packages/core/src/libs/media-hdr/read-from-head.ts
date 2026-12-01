import type { ReadBytes } from "./types.js";

/**
 * Reuses the initial read for ranges it covers. A short read marks the end of the file.
 */
const readFromHead = async (
	read: ReadBytes,
	headBytes: number,
): Promise<ReadBytes> => {
	const head = await read(0, headBytes);

	return async (start, length) =>
		head.length < headBytes || start + length <= head.length
			? head.subarray(start, start + length)
			: read(start, length);
};

export default readFromHead;
