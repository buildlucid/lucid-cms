import { readFileBoxes } from "./boxes";
import { latin1, startsWith } from "./bytes";
import findHeifMetadata from "./find-heif-metadata";
import findJpegMetadata from "./find-jpeg-metadata";
import findMovieMetadata from "./find-movie-metadata";
import findPngMetadata from "./find-png-metadata";
import findWebpMetadata from "./find-webp-metadata";
import removedKinds from "./removed-kinds";
import type { MetadataSettings, Patch, ReadBytes } from "./types";

/** Recognized first box types, including QuickTime files without `ftyp`. */
const FIRST_BOX_TYPES = new Set([
	"ftyp",
	"wide",
	"free",
	"skip",
	"mdat",
	"moov",
]);
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WINDOW_BYTES = 256 * 1024;

/** Serves small reads from a cached file slice. Each caller gets an editable copy. */
const readFile = (file: File): ReadBytes => {
	const slice = async (start: number, length: number) =>
		new Uint8Array(await file.slice(start, start + length).arrayBuffer());
	let window = { start: 0, bytes: new Uint8Array() };

	return async (start, length) => {
		if (length > WINDOW_BYTES) return slice(start, length);

		//* Hold a local view because concurrent reads can replace the cached slice.
		let current = window;
		const end = Math.min(start + length, file.size);
		if (start < current.start || end > current.start + current.bytes.length) {
			current = { start, bytes: await slice(start, WINDOW_BYTES) };
			window = current;
		}
		return current.bytes.slice(start - current.start, end - current.start);
	};
};

/** Detects file type from its signature because browser MIME types can be missing. */
const findMetadata = async (
	read: ReadBytes,
	size: number,
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const head = await read(0, 12);
	if (head[0] === 0xff && head[1] === 0xd8) {
		return findJpegMetadata(read, size, settings);
	}
	if (PNG_SIGNATURE.every((byte, index) => head[index] === byte)) {
		return findPngMetadata(read, size, settings);
	}
	if (startsWith(head, "RIFF") && startsWith(head, "WEBP", 8)) {
		return findWebpMetadata(read, size, settings);
	}
	if (!FIRST_BOX_TYPES.has(latin1.decode(head.subarray(4, 8)))) return [];

	//* HEIC Motion Photos contain a separate movie in `mpvd`.
	const boxes = await readFileBoxes(read, 0);
	const meta = boxes.find((box) => box.type === "meta");
	const mpvd = boxes.find((box) => box.type === "mpvd");
	const videoBoxes = mpvd
		? await readFileBoxes(read, mpvd.start, mpvd.end)
		: [];
	return [
		...(meta ? await findHeifMetadata(read, meta, settings) : []),
		...(await findMovieMetadata(read, boxes, settings)),
		...(await findMovieMetadata(read, videoBoxes, settings)),
	];
};

/** Applies patches using file slices and preserves the name, MIME type and modification date. */
const applyPatches = (file: File, patches: Patch[]) => {
	const parts: BlobPart[] = [];
	let position = 0;
	for (const patch of patches.toSorted((a, b) => a.offset - b.offset)) {
		//* Skip overlapping or out-of-bounds patches.
		const end = patch.offset + patch.bytes.length;
		if (patch.offset < position || end > file.size) continue;

		parts.push(file.slice(position, patch.offset), patch.bytes);
		position = end;
	}
	parts.push(file.slice(position));

	return new File(parts, file.name, {
		type: file.type,
		lastModified: file.lastModified,
	});
};

/**
 * Blanks selected photo and video metadata without re-encoding or resizing the file. Returns the
 * original if no patch applies or parsing fails.
 */
const removeMetadata = async (
	file: File,
	settings: MetadataSettings,
): Promise<File> => {
	if (removedKinds(settings).length === 0) return file;

	try {
		const patches = await findMetadata(readFile(file), file.size, settings);
		return patches.length > 0 ? applyPatches(file, patches) : file;
	} catch (error) {
		console.warn("Couldn't remove metadata from an upload:", error);
		return file;
	}
};

export default removeMetadata;
