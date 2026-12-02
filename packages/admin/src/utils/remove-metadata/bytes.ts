/**
 * Keeps string indexes aligned with byte offsets. Browsers decode Latin-1 as Windows-1252, so compare
 * bytes 0x80 to 0x9F directly.
 */
export const latin1 = new TextDecoder("latin1");

export const toView = (bytes: Uint8Array) =>
	new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** Checks for a one-byte-per-character string at `position`. */
export const startsWith = (bytes: Uint8Array, text: string, position = 0) =>
	latin1.decode(bytes.subarray(position, position + text.length)) === text;

/** Fills a byte range and returns whether any byte changed. */
export const blankRange = (
	bytes: Uint8Array,
	fill: number,
	start: number,
	end: number,
): boolean => {
	if (bytes.subarray(start, end).every((byte) => byte === fill)) return false;

	bytes.fill(fill, start, end);
	return true;
};
