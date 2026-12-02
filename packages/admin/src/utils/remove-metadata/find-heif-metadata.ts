import blankExifMetadata from "./blank-exif-metadata";
import blankXmpMetadata from "./blank-xmp-metadata";
import { type Box, readBoxes } from "./boxes";
import { latin1, toView } from "./bytes";
import type { Blank, MetadataSettings, Patch, ReadBytes } from "./types";

/** Maximum bytes to read from the HEIF item list. */
const MAX_META_BYTES = 4 * 1024 * 1024;
/** Size limit for EXIF and XMP items. */
const MAX_ITEM_BYTES = 4 * 1024 * 1024;

type Extent = { offset: number; length: number };

/** Reads an unsigned integer of the 0, 2, 4 or 8 bytes an `iloc` box gives its fields. */
const readSized = (view: DataView, offset: number, size: number) => {
	if (size === 8) return Number(view.getBigUint64(offset));
	if (size === 4) return view.getUint32(offset);
	if (size === 2) return view.getUint16(offset);
	return 0;
};

/** Maps EXIF and XMP item IDs to their blanking functions. */
const readMetadataItems = (meta: Uint8Array, iinf: Box) => {
	const view = toView(meta);
	const items = new Map<number, Blank>();
	if (iinf.start + 4 > iinf.end) return items;

	//* version and flags, then an entry count of 2 bytes, or 4 from version 1
	const entries = iinf.start + 4 + (view.getUint8(iinf.start) === 0 ? 2 : 4);
	for (const infe of readBoxes(meta, entries, iinf.end)) {
		const version = infe.start < infe.end ? view.getUint8(infe.start) : 0;
		if (version < 2) continue;

		//* version and flags, an item ID of 2 or 4 bytes, a protection index, then the type
		const idBytes = version === 2 ? 2 : 4;
		const type = infe.start + 4 + idBytes + 2;
		if (type + 4 > infe.end) continue;

		const id =
			idBytes === 2
				? view.getUint16(infe.start + 4)
				: view.getUint32(infe.start + 4);
		const itemType = latin1.decode(meta.subarray(type, type + 4));
		//* after the type comes the item's name, then a mime item's content type
		const contentType = latin1
			.decode(meta.subarray(type + 4, infe.end))
			.split("\0")[1];
		if (itemType === "Exif") items.set(id, blankExifMetadata);
		if (itemType === "mime" && contentType === "application/rdf+xml") {
			items.set(id, blankXmpMetadata);
		}
	}

	return items;
};

/** Reads local item extents from `iloc`, skipping external and derived items. */
const readItemExtents = (
	meta: Uint8Array,
	iloc: Box,
	/** Where the `idat` box's content starts in the file, for items stored in it. */
	idatStart: number | null,
) => {
	const view = toView(meta);
	const items = new Map<number, Extent[]>();
	let position = iloc.start;
	if (position + 6 > iloc.end) return items;

	const version = view.getUint8(position);
	//* version and flags, then the sizes of offsets, lengths, base offsets and indexes
	const offsetSize = view.getUint8(position + 4) >> 4;
	const lengthSize = view.getUint8(position + 4) & 0xf;
	const baseOffsetSize = view.getUint8(position + 5) >> 4;
	const indexSize = version === 0 ? 0 : view.getUint8(position + 5) & 0xf;
	const idBytes = version < 2 ? 2 : 4;
	position += 6;
	if (position + idBytes > iloc.end) return items;

	const count = readSized(view, position, idBytes);
	position += idBytes;
	for (let item = 0; item < count; item++) {
		const methodBytes = version === 0 ? 0 : 2;
		if (position + idBytes + methodBytes + 2 + baseOffsetSize + 2 > iloc.end) {
			break;
		}

		const id = readSized(view, position, idBytes);
		position += idBytes;
		const method = methodBytes ? view.getUint16(position) & 0xf : 0;
		position += methodBytes;
		const dataReference = view.getUint16(position);
		const baseOffset = readSized(view, position + 2, baseOffsetSize);
		position += 2 + baseOffsetSize;
		const extentCount = view.getUint16(position);
		position += 2;

		const extentBytes = indexSize + offsetSize + lengthSize;
		if (position + extentCount * extentBytes > iloc.end) break;
		const extents = Array.from({ length: extentCount }, (_, extent) => {
			const start = position + extent * extentBytes + indexSize;
			return {
				offset: baseOffset + readSized(view, start, offsetSize),
				length: readSized(view, start + offsetSize, lengthSize),
			};
		});
		position += extentCount * extentBytes;

		//* method 0 counts from the start of the file and method 1 from the idat box's content
		if (dataReference !== 0) continue;
		if (method === 0) items.set(id, extents);
		if (method === 1 && idatStart !== null) {
			items.set(
				id,
				extents.map((extent) => ({
					offset: idatStart + extent.offset,
					length: extent.length,
				})),
			);
		}
	}

	return items;
};

/** Finds patches for EXIF and XMP items listed in `meta`. */
const findHeifMetadata = async (
	read: ReadBytes,
	meta: Box,
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const bytes = await read(
		meta.offset,
		Math.min(meta.end - meta.offset, MAX_META_BYTES),
	);
	//* past the header, version and flags, counting from the box's start
	const children = readBoxes(bytes, meta.start - meta.offset + 4, bytes.length);
	const iinf = children.find((box) => box.type === "iinf");
	const iloc = children.find((box) => box.type === "iloc");
	const idat = children.find((box) => box.type === "idat");
	if (!iinf || !iloc) return [];

	const extents = readItemExtents(
		bytes,
		iloc,
		idat ? meta.offset + idat.start : null,
	);
	const patches: Patch[] = [];
	for (const [id, blank] of readMetadataItems(bytes, iinf)) {
		const itemExtents = extents.get(id) ?? [];
		const size = itemExtents.reduce(
			(total, extent) => total + extent.length,
			0,
		);
		if (size === 0 || size > MAX_ITEM_BYTES) continue;

		const chunks = await Promise.all(
			itemExtents.map((extent) => read(extent.offset, extent.length)),
		);
		if (
			chunks.some((chunk, index) => chunk.length !== itemExtents[index]?.length)
		) {
			continue;
		}

		const data = new Uint8Array(size);
		let position = 0;
		for (const chunk of chunks) {
			data.set(chunk, position);
			position += chunk.length;
		}

		if (!blank(data, settings)) continue;

		position = 0;
		for (const extent of itemExtents) {
			patches.push({
				offset: extent.offset,
				bytes: data.slice(position, position + extent.length),
			});
			position += extent.length;
		}
	}

	return patches;
};

export default findHeifMetadata;
