import blankExifMetadata from "./blank-exif-metadata";
import blankIptcMetadata from "./blank-iptc-metadata";
import blankXmpMetadata from "./blank-xmp-metadata";
import { latin1, toView } from "./bytes";
import type { Blank, MetadataSettings, Patch, ReadBytes } from "./types";

const SIGNATURE_BYTES = 8;
/** Plain, compressed and international text chunks, which can hold XMP or hex profiles. */
const TEXT_CHUNKS = new Set(["tEXt", "zTXt", "iTXt"]);
/** The keyword Adobe's XMP is written under. */
const XMP_KEYWORD = "XML:com.adobe.xmp";
/** Hex-encoded profiles, as ImageMagick writes, by their keywords. */
const HEX_PROFILES = new Map<string, Blank>([
	["Raw profile type exif", blankExifMetadata],
	["Raw profile type xmp", blankXmpMetadata],
	["Raw profile type 8bim", blankIptcMetadata],
]);
/** Private chunk type used to hide text that can't be blanked in place. */
const REMOVED_CHUNK = "skIp";

/** The CRC-32 table PNG checks each chunk's type and data with. */
const CRC_TABLE = Array.from({ length: 256 }, (_, value) => {
	let crc = value;
	for (let bit = 0; bit < 8; bit++) {
		crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
	}
	return crc >>> 0;
});

const crc32 = (bytes: Uint8Array) => {
	let crc = 0xffffffff;
	for (const byte of bytes) {
		crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
};

const inflate = async (bytes: Uint8Array<ArrayBuffer>) => {
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("deflate"));
	try {
		return new Uint8Array(await new Response(stream).arrayBuffer());
	} catch {
		return null;
	}
};

/** A hex profile's bytes: after a newline, its name and its length, each on a line of its own. */
const decodeHexProfile = (text: Uint8Array) => {
	const hex = latin1.decode(text).split("\n").slice(3).join("");
	return Uint8Array.from(hex.match(/[\da-f]{2}/gi) ?? [], (pair) =>
		Number.parseInt(pair, 16),
	);
};

/** Finds text after the null-terminated keyword. */
const findTextStart = (type: string, data: Uint8Array, keywordEnd: number) => {
	if (type === "tEXt") return keywordEnd + 1;
	//* a compression method
	if (type === "zTXt") return keywordEnd + 2;

	//* a compression flag and method, then a language and translated keyword, each ending in a null
	const languageEnd = data.indexOf(0, keywordEnd + 3);
	const translatedEnd =
		languageEnd === -1 ? -1 : data.indexOf(0, languageEnd + 1);
	return translatedEnd === -1 ? null : translatedEnd + 1;
};

/**
 * Returns an XMP or hex-profile payload with its blanking function. Only uncompressed XMP shares the
 * original buffer.
 */
const readTextMetadata = async (
	type: string,
	data: Uint8Array<ArrayBuffer>,
) => {
	const keywordEnd = data.indexOf(0);
	if (keywordEnd === -1) return null;

	const keyword = latin1.decode(data.subarray(0, keywordEnd));
	const profile = HEX_PROFILES.get(keyword);
	const start = findTextStart(type, data, keywordEnd);
	if ((keyword !== XMP_KEYWORD && !profile) || start === null) return null;

	const compressed =
		type === "zTXt" || (type === "iTXt" && data[keywordEnd + 1] === 1);
	const text = compressed
		? await inflate(data.subarray(start))
		: data.subarray(start);
	if (!text) return null;

	return profile
		? { blank: profile, bytes: decodeHexProfile(text), inPlace: false }
		: { blank: blankXmpMetadata, bytes: text, inPlace: !compressed };
};

/** Builds a patch for a chunk's type, data and CRC. */
const patchChunk = (offset: number, type: string, data: Uint8Array): Patch => {
	const bytes = new Uint8Array(data.length + 8);
	bytes.set(new TextEncoder().encode(type));
	bytes.set(data, 4);
	toView(bytes).setUint32(
		data.length + 4,
		crc32(bytes.subarray(0, data.length + 4)),
	);
	return { offset: offset + 4, bytes };
};

/**
 * Finds selected EXIF and text metadata without reading image data. Recomputes CRCs and replaces text
 * chunks that can't be blanked in place.
 */
const findPngMetadata = async (
	read: ReadBytes,
	size: number,
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const patches: Patch[] = [];
	let offset = SIGNATURE_BYTES;
	//* each chunk is its data's length, its type, the data, then a CRC of the type and data
	while (offset + 12 <= size) {
		const header = await read(offset, 8);
		const length = toView(header).getUint32(0);
		const type = latin1.decode(header.subarray(4, 8));
		if (type === "IEND" || offset + 12 + length > size) break;

		if (type === "eXIf") {
			const data = await read(offset + 8, length);
			if (blankExifMetadata(data, settings)) {
				patches.push(patchChunk(offset, type, data));
			}
		} else if (TEXT_CHUNKS.has(type)) {
			const data = await read(offset + 8, length);
			const text = await readTextMetadata(type, data);
			if (text?.blank(text.bytes, settings)) {
				patches.push(
					text.inPlace
						? patchChunk(offset, type, data)
						: patchChunk(offset, REMOVED_CHUNK, new Uint8Array(length)),
				);
			}
		}
		offset += 12 + length;
	}

	return patches;
};

export default findPngMetadata;
