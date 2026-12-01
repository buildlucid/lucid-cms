import type { MediaHdr } from "../../types/response.js";
import hdrFromTransfer from "./hdr-from-transfer.js";
import readFromHead from "./read-from-head.js";
import type { ReadBytes } from "./types.js";

/** Writers usually put the `meta` box straight after `ftyp`. */
const HEAD_BYTES = 64 * 1024;
/** Item and property lists, even for large tiled photos, fit well within this. */
const MAX_META_BYTES = 4 * 1024 * 1024;
/** Maximum boxes to scan for `meta`. */
const MAX_TOP_LEVEL_BOXES = 16;
/** The auxiliary image type Apple gives its gain maps. */
const APPLE_GAIN_MAP_AUX_TYPE = "urn:com:apple:photo:2020:aux:hdrgainmap";

type Box = {
	type: string;
	start: number;
	end: number;
};

const latin1 = new TextDecoder("latin1");

const toView = (bytes: Uint8Array) =>
	new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/**
 * Reads a box header within the bounds. A zero size extends to the end of the file.
 */
const readBoxHeader = (bytes: Uint8Array, offset: number, end: number) => {
	if (offset + 8 > end) return null;

	const view = toView(bytes);
	//* a size of 1 means a 64-bit size follows the type
	const compactSize = view.getUint32(offset);
	const headerSize = compactSize === 1 ? 16 : 8;
	if (offset + headerSize > end) return null;

	return {
		type: latin1.decode(bytes.subarray(offset + 4, offset + 8)),
		headerSize,
		size:
			compactSize === 1 ? Number(view.getBigUint64(offset + 8)) : compactSize,
	};
};

/** Reads boxes within the given bounds. */
const readBoxes = (bytes: Uint8Array, start: number, end: number): Box[] => {
	const boxes: Box[] = [];
	let offset = start;
	while (true) {
		const header = readBoxHeader(bytes, offset, end);
		if (!header) break;

		const size = header.size === 0 ? end - offset : header.size;
		if (size < header.headerSize || offset + size > end) break;

		boxes.push({
			type: header.type,
			start: offset + header.headerSize,
			end: offset + size,
		});
		offset += size;
	}

	return boxes;
};

/** Reads the top-level `meta` box's content, past its version and flags. */
const readMeta = async (read: ReadBytes): Promise<Uint8Array | null> => {
	const readAt = await readFromHead(read, HEAD_BYTES);

	let offset = 0;
	for (let index = 0; index < MAX_TOP_LEVEL_BOXES; index++) {
		const bytes = await readAt(offset, 16);
		const header = readBoxHeader(bytes, 0, bytes.length);
		if (!header) return null;

		if (header.type === "meta") {
			const length = Math.min(header.size || MAX_META_BYTES, MAX_META_BYTES);
			const meta = await readAt(offset, length);
			//* past the header, version and flags
			return meta.subarray(header.headerSize + 4);
		}
		//* nothing follows a box that runs to the end of the file
		if (header.size < header.headerSize) return null;

		offset += header.size;
	}

	return null;
};

/** The item ID in a `pitm` box, which names the image the file shows. */
const readPrimaryItemId = (meta: Uint8Array, pitm: Box): number | null => {
	const view = toView(meta);
	//* version and flags, then an ID of 2 bytes, or 4 from version 1
	const wide = view.getUint8(pitm.start) !== 0;
	if (pitm.start + 4 + (wide ? 4 : 2) > pitm.end) return null;

	return wide ? view.getUint32(pitm.start + 4) : view.getUint16(pitm.start + 4);
};

/** The 1-based `ipco` indexes of the properties an `ipma` box gives an item. */
const readItemProperties = (
	meta: Uint8Array,
	ipma: Box,
	itemId: number,
): number[] => {
	const view = toView(meta);
	if (ipma.start + 8 > ipma.end) return [];

	//* item IDs take 4 bytes from version 1, and flag 1 widens indexes to 15 bits from 7
	const idBytes = view.getUint8(ipma.start) === 0 ? 2 : 4;
	const indexBytes = (view.getUint8(ipma.start + 3) & 1) === 1 ? 2 : 1;
	const entries = view.getUint32(ipma.start + 4);
	let offset = ipma.start + 8;
	for (let entry = 0; entry < entries; entry++) {
		if (offset + idBytes + 1 > ipma.end) return [];
		const id = idBytes === 2 ? view.getUint16(offset) : view.getUint32(offset);
		const count = view.getUint8(offset + idBytes);
		offset += idBytes + 1;
		if (offset + count * indexBytes > ipma.end) return [];

		if (id === itemId) {
			return Array.from({ length: count }, (_, index) =>
				indexBytes === 2
					? view.getUint16(offset + index * 2) & 0x7fff
					: view.getUint8(offset + index) & 0x7f,
			);
		}
		offset += count * indexBytes;
	}

	return [];
};

/** The HDR kind of an `nclx` colour box's transfer characteristic. Null for other properties. */
const readColourHdr = (meta: Uint8Array, property: Box): MediaHdr | null => {
	if (property.type !== "colr" || property.start + 10 > property.end) {
		return null;
	}
	if (
		latin1.decode(meta.subarray(property.start, property.start + 4)) !== "nclx"
	) {
		return null;
	}

	//* colour primaries, then the transfer characteristic
	return hdrFromTransfer(toView(meta).getUint16(property.start + 6));
};

/** Whether a property marks Apple's auxiliary gain map image. */
const isAppleGainMap = (meta: Uint8Array, property: Box) => {
	if (property.type !== "auxC") return false;

	//* version and flags, then the type as a null-terminated string
	const auxType = latin1
		.decode(meta.subarray(property.start + 4, property.end))
		.split("\0")[0];
	return auxType === APPLE_GAIN_MAP_AUX_TYPE;
};

/** Whether an `iinf` box lists a `tmap` item, the ISO 21496-1 gain map. */
const hasToneMapItem = (meta: Uint8Array, iinf: Box) => {
	const version = meta[iinf.start];
	//* version, flags and an entry count of 2 or 4 bytes
	const entriesStart = iinf.start + 4 + (version === 0 ? 2 : 4);

	return readBoxes(meta, entriesStart, iinf.end).some((infe) => {
		const infeVersion = meta[infe.start];
		if (infeVersion === undefined || infeVersion < 2) return false;
		//* version and flags, an item ID of 2 or 4 bytes, then a protection index
		const itemType = infe.start + 4 + (infeVersion === 2 ? 2 : 4) + 2;
		return latin1.decode(meta.subarray(itemType, itemType + 4)) === "tmap";
	});
};

/**
 * Detects PQ and HLG from the primary `nclx` box and gain maps from `tmap` or Apple's auxiliary image.
 */
const detectHeifHdr = async (read: ReadBytes): Promise<MediaHdr | null> => {
	const meta = await readMeta(read);
	if (!meta) return null;

	const boxes = readBoxes(meta, 0, meta.length);
	const iprp = boxes.find((box) => box.type === "iprp");
	const iprpBoxes = iprp ? readBoxes(meta, iprp.start, iprp.end) : [];
	const ipco = iprpBoxes.find((box) => box.type === "ipco");
	const properties = ipco ? readBoxes(meta, ipco.start, ipco.end) : [];

	//* only the primary image's colour box counts, as a gain map's alternate image has its own
	const pitm = boxes.find((box) => box.type === "pitm");
	const primaryId = pitm ? readPrimaryItemId(meta, pitm) : null;
	const primaryHdr =
		primaryId === null
			? null
			: (iprpBoxes
					.filter((box) => box.type === "ipma")
					.flatMap((ipma) => readItemProperties(meta, ipma, primaryId))
					.map((index) => properties[index - 1])
					.map((property) => (property ? readColourHdr(meta, property) : null))
					.find((hdr) => hdr !== null) ?? null);
	//* an HDR primary image needs tone-mapping to SDR, even when a gain map goes with it
	if (primaryHdr) return primaryHdr;

	const hasGainMap =
		boxes.some((box) => box.type === "iinf" && hasToneMapItem(meta, box)) ||
		properties.some((property) => isAppleGainMap(meta, property));
	return hasGainMap ? "gain-map" : null;
};

export default detectHeifHdr;
