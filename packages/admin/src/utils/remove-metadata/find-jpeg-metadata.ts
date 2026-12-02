import blankExifMetadata from "./blank-exif-metadata";
import blankIptcMetadata from "./blank-iptc-metadata";
import blankXmpMetadata from "./blank-xmp-metadata";
import { readFileBoxes } from "./boxes";
import { blankRange, latin1, startsWith, toView } from "./bytes";
import findMotionVideo from "./find-motion-video";
import findMovieMetadata from "./find-movie-metadata";
import { readSamsungTrailer, type SamsungBlock } from "./samsung-trailer";
import { readEntries } from "./tiff";
import type { Blank, MetadataSettings, Patch, ReadBytes } from "./types";
import { findTaggedPeople } from "./xmp";

/** JPEG metadata sits in segments of up to 64 KiB each, before the image data. */
const HEAD_BYTES = 256 * 1024;
/** A secondary image's own metadata follows its start marker. */
const SECONDARY_HEAD_BYTES = 64 * 1024;
/** Multi-picture files can list many images, but an HDR gain map is one of the first. */
const MAX_SECONDARY_IMAGES = 4;

const APP1 = 0xe1;
const APP2 = 0xe2;
const APP13 = 0xed;
const EXIF_HEADER = "Exif\0\0";
const XMP_HEADER = "http://ns.adobe.com/xap/1.0/\0";
/** Photoshop image resources, which hold IPTC-IIM. */
const PHOTOSHOP_HEADER = "Photoshop 3.0\0";
const MPF_HEADER = "MPF\0";
/** The MPF tag listing each image's size and offset. */
const MP_ENTRY_TAG = 0xb002;
const MP_ENTRY_BYTES = 16;

/** Samsung trailer tags for capture time, network country code and edit time zone. */
const SAMSUNG_BLOCKS: Partial<Record<number, keyof MetadataSettings>> = {
	0x0a01: "dateTaken",
	0x0aa1: "location",
	0x0e41: "dateTaken",
};

/** Metadata segments keyed by marker and payload prefix. */
const BLANKERS: Array<{ marker: number; header: string; blank: Blank }> = [
	{ marker: APP1, header: EXIF_HEADER, blank: blankExifMetadata },
	{ marker: APP1, header: XMP_HEADER, blank: blankXmpMetadata },
	{ marker: APP13, header: PHOTOSHOP_HEADER, blank: blankIptcMetadata },
];

type Segment = {
	marker: number;
	start: number;
	data: Uint8Array;
};

/** Reads JPEG metadata segments, using absolute file offsets. */
const readSegments = (bytes: Uint8Array, offset: number): Segment[] => {
	if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return [];

	const view = toView(bytes);
	const segments: Segment[] = [];
	let position = 2;
	while (position + 4 <= bytes.length && view.getUint8(position) === 0xff) {
		//* any number of 0xFF fill bytes may come before a marker
		if (view.getUint8(position + 1) === 0xff) {
			position++;
			continue;
		}

		const marker = view.getUint8(position + 1);
		//* start of scan, or end of image
		if (marker === 0xda || marker === 0xd9) break;

		const length = view.getUint16(position + 2);
		const end = position + 2 + length;
		if (length < 2 || end > bytes.length) break;

		segments.push({
			marker,
			start: offset + position + 4,
			data: bytes.subarray(position + 4, end),
		});
		position = end;
	}

	return segments;
};

/** Finds secondary JPEGs from MPF entries. */
const readSecondaryImageOffsets = (segment: Segment): number[] => {
	//* offsets count from the TIFF header after "MPF\0"
	const tiff = segment.data.subarray(MPF_HEADER.length);
	if (tiff.length < 8) return [];

	const view = toView(tiff);
	const littleEndian = tiff[0] === 0x49;
	const entry = readEntries(
		view,
		view.getUint32(4, littleEndian),
		littleEndian,
	).find((entry) => view.getUint16(entry, littleEndian) === MP_ENTRY_TAG);
	if (entry === undefined) return [];

	//* the entries' size, then their offset
	const images = Math.min(
		Math.floor(view.getUint32(entry + 4, littleEndian) / MP_ENTRY_BYTES),
		MAX_SECONDARY_IMAGES + 1,
	);
	const entries = view.getUint32(entry + 8, littleEndian);
	const offsets: number[] = [];
	//* the first entry is the primary image
	for (let image = 1; image < images; image++) {
		const imageEntry = entries + image * MP_ENTRY_BYTES;
		if (imageEntry + MP_ENTRY_BYTES > tiff.length) break;

		//* attributes and size, then the offset
		const offset = view.getUint32(imageEntry + 8, littleEndian);
		if (offset > 0) offsets.push(segment.start + MPF_HEADER.length + offset);
	}

	return offsets;
};

/** Builds patches for selected EXIF, XMP and IPTC metadata. */
const blankSegments = (
	segments: Segment[],
	settings: MetadataSettings,
	/** Names of the people tagged in the photo, from its XMP. */
	people: ReadonlySet<string>,
): Patch[] =>
	segments.flatMap((segment) => {
		const blanker = BLANKERS.find(
			({ marker, header }) =>
				segment.marker === marker && startsWith(segment.data, header),
		);
		if (!blanker) return [];

		const bytes = segment.data.slice(blanker.header.length);
		return blanker.blank(bytes, settings, people)
			? [{ offset: segment.start + blanker.header.length, bytes }]
			: [];
	});

/** Blanks selected Samsung trailer values with spaces. */
const blankSamsungBlocks = async (
	read: ReadBytes,
	samsung: SamsungBlock[],
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const removed = samsung.filter((block) => {
		const kind = SAMSUNG_BLOCKS[block.type];
		return kind !== undefined && settings[kind] === "remove";
	});
	const patches = await Promise.all(
		removed.map(async (block): Promise<Patch[]> => {
			const bytes = await read(block.start, block.end - block.start);
			return blankRange(bytes, 0x20, 0, bytes.length)
				? [{ offset: block.start, bytes }]
				: [];
		}),
	);
	return patches.flat();
};

/** Finds metadata patches in JPEG segments, secondary images, Samsung trailers and Motion Photo videos. */
const findJpegMetadata = async (
	read: ReadBytes,
	/** The file's size, as a Motion Photo's video sits at its end. */
	size: number,
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const segments = readSegments(await read(0, HEAD_BYTES), 0);
	const mpf = segments.find(
		(segment) =>
			segment.marker === APP2 && startsWith(segment.data, MPF_HEADER),
	);
	const secondaryImages = mpf
		? await Promise.all(
				readSecondaryImageOffsets(mpf).map(async (offset) =>
					readSegments(await read(offset, SECONDARY_HEAD_BYTES), offset),
				),
			)
		: [];

	const xmpSegment = segments.find(
		(segment) =>
			segment.marker === APP1 && startsWith(segment.data, XMP_HEADER),
	);
	const xmp = xmpSegment ? latin1.decode(xmpSegment.data) : "";
	const people =
		settings.people === "remove" ? findTaggedPeople(xmp) : new Set<string>();
	const samsung = await readSamsungTrailer(read, size);
	const video = await findMotionVideo(read, size, xmp, samsung);
	const videoBoxes =
		video === null ? [] : await readFileBoxes(read, video, size);

	return [
		...[segments, ...secondaryImages].flatMap((image) =>
			blankSegments(image, settings, people),
		),
		...(await blankSamsungBlocks(read, samsung, settings)),
		...(await findMovieMetadata(read, videoBoxes, settings)),
	];
};

export default findJpegMetadata;
