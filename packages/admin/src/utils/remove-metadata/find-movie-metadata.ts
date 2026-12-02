import blankXmpMetadata from "./blank-xmp-metadata";
import { type Box, readBoxes, readFileBoxes } from "./boxes";
import { blankRange, latin1, toView } from "./bytes";
import type { MetadataSettings, Patch, ReadBytes } from "./types";

/** Read limit for user data, metadata and header boxes. */
const MAX_BOX_BYTES = 4 * 1024 * 1024;
/** The start of Apple's metadata keys for where a video was recorded. */
const APPLE_LOCATION_KEY = "com.apple.quicktime.location.";
/** Apple's metadata key for when a video was recorded. */
const APPLE_DATE_KEY = "com.apple.quicktime.creationdate";
/** The QuickTime user data box holding a location as ISO 6709 text. */
const LOCATION_BOX = "©xyz";
/** The QuickTime user data box holding a recording date. */
const DATE_BOX = "©day";
/** The 3GPP user data box holding a location's name and coordinates. */
const LOCI_BOX = "loci";
/** The `data` box type for UTF-8 text. */
const TEXT_TYPE = 1;
/** Adobe's top-level XMP box UUID. */
const XMP_UUID = "be7acfcb97a942e89c71999491e3afac";

/** The names in a `keys` box, which `ilst` items refer to by their 1-based position. */
const readKeys = (bytes: Uint8Array, keys: Box): string[] => {
	const view = toView(bytes);
	//* version and flags, then the entry count
	let position = keys.start + 4;
	if (position + 4 > keys.end) return [];

	const count = view.getUint32(position);
	position += 4;
	const names: string[] = [];
	for (let index = 0; index < count; index++) {
		if (position + 8 > keys.end) break;
		//* each entry is its size, a namespace, then the name
		const size = view.getUint32(position);
		if (size < 8 || position + size > keys.end) break;

		names.push(latin1.decode(bytes.subarray(position + 8, position + size)));
		position += size;
	}

	return names;
};

/** Checks whether an item matches the removal settings by box type or Apple key. */
const isRemoved = (settings: MetadataSettings, type: string, key?: string) =>
	(settings.location === "remove" &&
		(type === LOCATION_BOX || key?.startsWith(APPLE_LOCATION_KEY) === true)) ||
	(settings.dateTaken === "remove" &&
		(type === DATE_BOX || key === APPLE_DATE_KEY));

/** Blanks `data` values with spaces for text and zeros for other types. */
const blankItemValues = (bytes: Uint8Array, item: Box): boolean => {
	const view = toView(bytes);
	let changed = false;
	for (const data of readBoxes(bytes, item.start, item.end)) {
		//* a type, then a locale, then the value
		const value = data.start + 8;
		if (data.type !== "data" || value >= data.end) continue;

		const type = view.getUint32(data.start) & 0xffffff;
		if (blankRange(bytes, type === TEXT_TYPE ? 0x20 : 0, value, data.end)) {
			changed = true;
		}
	}

	return changed;
};

/** Blanks selected `ilst` items by Apple key or box type. */
const blankMetadata = (
	bytes: Uint8Array,
	meta: Box,
	settings: MetadataSettings,
): boolean => {
	const view = toView(bytes);
	let start = meta.start;
	//* MP4's meta has a version and flags where QuickTime's doesn't, and no child box has a size of 0
	if (start + 4 <= meta.end && view.getUint32(start) === 0) start += 4;

	const children = readBoxes(bytes, start, meta.end);
	const keysBox = children.find((box) => box.type === "keys");
	const keys = keysBox ? readKeys(bytes, keysBox) : [];
	const ilst = children.find((box) => box.type === "ilst");
	if (!ilst) return false;

	let changed = false;
	for (const item of readBoxes(bytes, ilst.start, ilst.end)) {
		//* items keyed through a `keys` box use its position as their type
		const key = keys[view.getUint32(item.offset + 4) - 1];
		if (isRemoved(settings, item.type, key) && blankItemValues(bytes, item)) {
			changed = true;
		}
	}

	return changed;
};

/** Blanks QuickTime text entries, one per language. */
const blankUserDataText = (bytes: Uint8Array, box: Box): boolean => {
	const view = toView(bytes);
	let changed = false;
	let position = box.start;
	//* each entry is a 2-byte length and a language, then the text, which is cut at the box's end
	while (position + 4 < box.end) {
		const text = position + 4;
		const end = Math.min(text + view.getUint16(position), box.end);
		if (blankRange(bytes, 0x20, text, end)) changed = true;
		position = end;
	}

	return changed;
};

/** Blanks selected text, location and XMP metadata inside `udta`. */
const blankUserData = (
	bytes: Uint8Array,
	udta: Box,
	settings: MetadataSettings,
): boolean => {
	let changed = false;
	for (const box of readBoxes(bytes, udta.start, udta.end)) {
		switch (box.type) {
			case LOCATION_BOX:
			case DATE_BOX:
				if (isRemoved(settings, box.type) && blankUserDataText(bytes, box)) {
					changed = true;
				}
				break;
			//* Replace `loci` with a `free` box so zeroed coordinates don't read as 0,0.
			case LOCI_BOX:
				if (settings.location === "remove") {
					bytes.set(new TextEncoder().encode("free"), box.offset + 4);
					bytes.fill(0, box.start, box.end);
					changed = true;
				}
				break;
			case "meta":
				if (blankMetadata(bytes, box, settings)) changed = true;
				break;
			case "XMP_":
				if (blankXmpMetadata(bytes.subarray(box.start, box.end), settings)) {
					changed = true;
				}
				break;
		}
	}

	return changed;
};

/** Blanks XMP after the Adobe box's UUID. */
const blankXmpBox = (
	bytes: Uint8Array,
	box: Box,
	settings: MetadataSettings,
): boolean => {
	const uuid = Array.from(bytes.subarray(box.start, box.start + 16), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");

	return (
		uuid === XMP_UUID &&
		blankXmpMetadata(bytes.subarray(box.start + 16, box.end), settings)
	);
};

/** Zeroes the creation and modification times in an mvhd, tkhd or mdhd box. */
const blankTimes = (bytes: Uint8Array, box: Box): boolean => {
	//* version and flags, then two times of 4 bytes, or 8 from version 1
	const start = box.start + 4;
	const end = start + (bytes[start - 4] === 1 ? 16 : 8);
	return end <= box.end && blankRange(bytes, 0, start, end);
};

/** Finds the movie, track and media headers without reading their payloads. */
const findTimedBoxes = async (
	read: ReadBytes,
	moovChildren: Box[],
): Promise<Box[]> => {
	const tracks = await Promise.all(
		moovChildren
			.filter((box) => box.type === "trak")
			.map(async (trak) => {
				const trakChildren = await readFileBoxes(read, trak.start, trak.end);
				const mdia = trakChildren.find((box) => box.type === "mdia");
				const mdiaChildren = mdia
					? await readFileBoxes(read, mdia.start, mdia.end)
					: [];
				return [...trakChildren, ...mdiaChildren];
			}),
	);

	return [...moovChildren, ...tracks.flat()].filter(
		(box) => box.type === "mvhd" || box.type === "tkhd" || box.type === "mdhd",
	);
};

/** Reads a small box and returns a patch if blanking changed it. */
const patchBox = async (
	read: ReadBytes,
	box: Box,
	blank: (bytes: Uint8Array, box: Box, settings: MetadataSettings) => boolean,
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const size = box.end - box.offset;
	if (size > MAX_BOX_BYTES) return [];

	const bytes = await read(box.offset, size);
	const ownBox = {
		...box,
		offset: 0,
		start: box.start - box.offset,
		end: size,
	};
	if (bytes.length !== size || !blank(bytes, ownBox, settings)) {
		return [];
	}
	return [{ offset: box.offset, bytes }];
};

/** Finds metadata patches in MP4 and MOV, reading only the boxes that hold user data, timestamps or XMP. */
const findMovieMetadata = async (
	read: ReadBytes,
	boxes: Box[],
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const moov = boxes.find((box) => box.type === "moov");
	const children = moov ? await readFileBoxes(read, moov.start, moov.end) : [];
	const timedBoxes =
		settings.dateTaken === "remove" ? await findTimedBoxes(read, children) : [];

	const patches = await Promise.all([
		...children
			.filter((box) => box.type === "udta")
			.map((box) => patchBox(read, box, blankUserData, settings)),
		...children
			.filter((box) => box.type === "meta")
			.map((box) => patchBox(read, box, blankMetadata, settings)),
		...boxes
			.filter((box) => box.type === "uuid")
			.map((box) => patchBox(read, box, blankXmpBox, settings)),
		...timedBoxes.map((box) => patchBox(read, box, blankTimes, settings)),
	]);
	return patches.flat();
};

export default findMovieMetadata;
