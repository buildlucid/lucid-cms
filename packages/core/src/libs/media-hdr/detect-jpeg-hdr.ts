import type { MediaHdr } from "../../types/response.js";
import type { ReadBytes } from "./types.js";

/** JPEG metadata sits in APP segments of up to 64 KiB each, before the image data. */
const HEAD_BYTES = 256 * 1024;
/** A gain map image's own metadata follows its start marker. */
const GAIN_MAP_HEAD_BYTES = 64 * 1024;
/** Multi-picture files can list many images, but a gain map is one of the first. */
const MAX_SECONDARY_IMAGES = 4;

const APP1 = 0xe1;
const APP2 = 0xe2;
const XMP_HEADER = "http://ns.adobe.com/xap/1.0/\0";
const MPF_HEADER = "MPF\0";
const ISO_GAIN_MAP_HEADER = "urn:iso:std:iso:ts:21496:-1\0";
/** XMP namespaces of Adobe's gain maps (which Ultra HDR uses) and Apple's. */
const GAIN_MAP_NAMESPACES = [
	"http://ns.adobe.com/hdr-gain-map/1.0/",
	"http://ns.apple.com/HDRGainMap/1.0/",
];
/** The MPF tag listing each image's size and offset. */
const MP_ENTRY_TAG = 0xb002;
const MP_ENTRY_BYTES = 16;

type Segment = {
	marker: number;
	start: number;
	data: Uint8Array;
};

const latin1 = new TextDecoder("latin1");

const startsWith = (data: Uint8Array, header: string) =>
	latin1.decode(data.subarray(0, header.length)) === header;

/** Reads metadata segments before the image data. */
const readSegments = (bytes: Uint8Array): Segment[] => {
	if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return [];

	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const segments: Segment[] = [];
	let offset = 2;
	while (offset + 4 <= bytes.length && view.getUint8(offset) === 0xff) {
		const marker = view.getUint8(offset + 1);
		//* start of scan, or end of image
		if (marker === 0xda || marker === 0xd9) break;

		const length = view.getUint16(offset + 2);
		const end = offset + 2 + length;
		if (length < 2 || end > bytes.length) break;

		segments.push({
			marker,
			start: offset + 4,
			data: bytes.subarray(offset + 4, end),
		});
		offset = end;
	}

	return segments;
};

/** Whether an image's metadata marks it as a gain map. */
const hasGainMapMetadata = (segments: Segment[]) =>
	segments.some((segment) => {
		if (segment.marker === APP2) {
			return startsWith(segment.data, ISO_GAIN_MAP_HEADER);
		}
		if (segment.marker !== APP1 || !startsWith(segment.data, XMP_HEADER)) {
			return false;
		}

		const xmp = latin1.decode(segment.data);
		return GAIN_MAP_NAMESPACES.some((namespace) => xmp.includes(namespace));
	});

/** Where a multi-picture JPEG's other images start, from its MPF segment's MP entries. */
const readSecondaryImageOffsets = (segment: Segment): number[] => {
	//* offsets count from the TIFF-style header after "MPF\0"
	const header = MPF_HEADER.length;
	const { data } = segment;
	if (data.length < header + 8) return [];

	const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
	const littleEndian =
		latin1.decode(data.subarray(header, header + 2)) === "II";
	const ifd = header + view.getUint32(header + 4, littleEndian);
	if (ifd + 2 > data.length) return [];

	const tags = view.getUint16(ifd, littleEndian);
	for (let index = 0; index < tags; index++) {
		const tag = ifd + 2 + index * 12;
		if (tag + 12 > data.length) return [];
		if (view.getUint16(tag, littleEndian) !== MP_ENTRY_TAG) continue;

		const images = Math.min(
			Math.floor(view.getUint32(tag + 4, littleEndian) / MP_ENTRY_BYTES),
			MAX_SECONDARY_IMAGES + 1,
		);
		const entries = header + view.getUint32(tag + 8, littleEndian);
		const offsets: number[] = [];
		//* the first entry is the primary image
		for (let image = 1; image < images; image++) {
			const entry = entries + image * MP_ENTRY_BYTES;
			if (entry + MP_ENTRY_BYTES > data.length) break;

			//* attributes and size, then the offset
			const offset = view.getUint32(entry + 8, littleEndian);
			if (offset > 0) offsets.push(segment.start + header + offset);
		}
		return offsets;
	}

	return [];
};

/**
 * Checks MPF-listed images for gain maps. The primary image can retain stale HDR metadata after conversion.
 */
const detectJpegHdr = async (read: ReadBytes): Promise<MediaHdr | null> => {
	const segments = readSegments(await read(0, HEAD_BYTES));
	const mpf = segments.find(
		(segment) =>
			segment.marker === APP2 && startsWith(segment.data, MPF_HEADER),
	);
	if (!mpf) return null;

	for (const offset of readSecondaryImageOffsets(mpf)) {
		const image = await read(offset, GAIN_MAP_HEAD_BYTES);
		if (hasGainMapMetadata(readSegments(image))) return "gain-map";
	}

	return null;
};

export default detectJpegHdr;
