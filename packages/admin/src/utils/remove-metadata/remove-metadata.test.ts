// @vitest-environment node
import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { latin1 } from "./bytes";
import removeMetadata from "./remove-metadata";
import type { MetadataSettings } from "./types";

/** One byte per character, so box types such as ©xyz keep their single byte. */
const ascii = (text: string) =>
	Uint8Array.from(text, (character) => character.charCodeAt(0));
const bytes = (...values: number[]) => new Uint8Array(values);
const concat = (...parts: Uint8Array[]) => {
	const result = new Uint8Array(
		parts.reduce((size, part) => size + part.length, 0),
	);
	let offset = 0;
	for (const part of parts) {
		result.set(part, offset);
		offset += part.length;
	}
	return result;
};
const u16 = (value: number) => bytes(value >> 8, value & 0xff);
const u32 = (value: number, littleEndian = false) => {
	const result = new Uint8Array(4);
	new DataView(result.buffer).setUint32(0, value, littleEndian);
	return result;
};

const DEFAULTS: MetadataSettings = {
	location: "remove",
	serialNumbers: "remove",
	dateTaken: "keep",
	people: "remove",
};

const strip = async (
	file: Uint8Array<ArrayBuffer>,
	settings: MetadataSettings = DEFAULTS,
) => {
	const original = new File([file], "upload", { lastModified: 1 });
	const result = await removeMetadata(original, settings);
	const stripped = new Uint8Array(await result.arrayBuffer());
	return { result, original, stripped, text: latin1.decode(stripped) };
};

/** Writes a 12-byte IFD entry: its tag, type, value count, then the value or its offset. */
const writeEntry = (
	view: DataView,
	at: number,
	entry: { tag: number; type: number; count: number; value: number },
) => {
	view.setUint16(at, entry.tag, true);
	view.setUint16(at + 2, entry.type, true);
	view.setUint32(at + 4, entry.count, true);
	view.setUint32(at + 8, entry.value, true);
};

/**
 * Little-endian TIFF data: IFD0 at 8 with an orientation of 6 and the GPS IFD at 38, which holds a
 * latitude whose three rationals sit at 68.
 */
const exifTiff = () => {
	const tiff = new Uint8Array(92);
	const view = new DataView(tiff.buffer);
	tiff.set(ascii("II"));
	view.setUint16(2, 42, true);
	view.setUint32(4, 8, true);
	view.setUint16(8, 2, true);
	//* orientation 6, then the GPS IFD
	writeEntry(view, 10, { tag: 0x0112, type: 3, count: 1, value: 6 });
	writeEntry(view, 22, { tag: 0x8825, type: 4, count: 1, value: 38 });
	view.setUint16(38, 2, true);
	//* the latitude's reference, inline, then its three rationals
	writeEntry(view, 40, { tag: 0x0001, type: 2, count: 2, value: 0 });
	tiff.set(ascii("N\0"), 48);
	writeEntry(view, 52, { tag: 0x0002, type: 5, count: 3, value: 68 });
	for (const [index, value] of [51, 30, 26].entries()) {
		view.setUint32(68 + index * 8, value, true);
		view.setUint32(72 + index * 8, 1, true);
	}
	return tiff;
};

/**
 * Little-endian TIFF data: IFD0 at 8 with a date and the Exif IFD at 38, which holds the date taken
 * and the camera's serial number. Their text sits at 68, 88 and 108.
 */
const datedTiff = () => {
	const tiff = new Uint8Array(114);
	const view = new DataView(tiff.buffer);
	tiff.set(ascii("II"));
	view.setUint16(2, 42, true);
	view.setUint32(4, 8, true);
	view.setUint16(8, 2, true);
	writeEntry(view, 10, { tag: 0x0132, type: 2, count: 20, value: 68 });
	writeEntry(view, 22, { tag: 0x8769, type: 4, count: 1, value: 38 });
	view.setUint16(38, 2, true);
	writeEntry(view, 40, { tag: 0x9003, type: 2, count: 20, value: 88 });
	writeEntry(view, 52, { tag: 0xa431, type: 2, count: 6, value: 108 });
	tiff.set(ascii("2024:05:01 10:00:00\0"), 68);
	tiff.set(ascii("2024:05:01 10:00:00\0"), 88);
	tiff.set(ascii("SN123\0"), 108);
	return tiff;
};

/** Checks GPS data is cleared while the header and IFD0 are preserved. */
const expectBlankedGps = (tiff: Uint8Array) => {
	expect(tiff.subarray(0, 38)).toEqual(exifTiff().subarray(0, 38));
	expect(tiff.subarray(38, 92)).toEqual(new Uint8Array(54));
};

// ----------------------------------------
// JPEG
const segment = (marker: number, data: Uint8Array) =>
	concat(bytes(0xff, marker), u16(data.length + 2), data);
const jpeg = (...segments: Uint8Array[]) =>
	concat(
		bytes(0xff, 0xd8),
		...segments,
		bytes(0xff, 0xda, 0x00, 0x02, 0xff, 0xd9),
	);
const exifSegment = () => segment(0xe1, concat(ascii("Exif\0\0"), exifTiff()));
const XMP = [
	'<rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GPSLatitude="51,30.0N" drone-dji:GpsLongitude="-0.1246" photoshop:City="London" aux:SerialNumber="SN123" xmp:CreateDate="2024-05-01T10:00:00" dc:creator="Will">',
	"<exif:GPSAreaInformation/><exif:GPSLongitude>0,7.5W</exif:GPSLongitude>",
	'<Iptc4xmpExt:LocationShown><rdf:Bag><rdf:li rdf:about="a>b" Iptc4xmpExt:Sublocation="Downing Street"/></rdf:Bag></Iptc4xmpExt:LocationShown>',
	"<mwg-rs:Name>Alice</mwg-rs:Name>",
	"<Iptc4xmpExt:PersonInImage><rdf:Bag><rdf:li>Bob</rdf:li></rdf:Bag></Iptc4xmpExt:PersonInImage>",
	"<dc:subject><rdf:Bag><rdf:li>Bob</rdf:li><rdf:li>Sunset</rdf:li></rdf:Bag></dc:subject>",
	"<lr:hierarchicalSubject><rdf:Bag><rdf:li>People|Bob</rdf:li><rdf:li>Places|Beach</rdf:li></rdf:Bag></lr:hierarchicalSubject>",
	"<digiKam:TagsList><rdf:Seq><rdf:li>People/Bob</rdf:li></rdf:Seq></digiKam:TagsList>",
	"<mediapro:CatalogSets><rdf:Bag><rdf:li>People|Bob</rdf:li></rdf:Bag></mediapro:CatalogSets>",
	"</rdf:Description>",
].join("");
const xmpSegment = () =>
	segment(0xe1, ascii(`http://ns.adobe.com/xap/1.0/\0${XMP}`));
/** An MPF index of the primary image and one more at `offset` from its TIFF header. */
const mpf = (offset: number) =>
	segment(
		0xe2,
		concat(
			ascii("MPF\0MM"),
			u16(0x2a),
			u32(8),
			u16(1),
			concat(u16(0xb002), u16(7), u32(32), u32(26)),
			u32(0),
			concat(u32(0), u32(0), u32(0), u16(0), u16(0)),
			concat(u32(0), u32(0), u32(offset), u16(0), u16(0)),
		),
	);

describe("removeMetadata in JPEGs", () => {
	it("empties the GPS IFD and blanks XMP location, serial numbers, people and their keywords, keeping the size and everything else", async () => {
		const { stripped, text } = await strip(jpeg(exifSegment(), xmpSegment()));

		//* SOI, the APP1 marker and length, then "Exif\0\0"
		expectBlankedGps(stripped.subarray(12, 104));
		expect(stripped.length).toBe(jpeg(exifSegment(), xmpSegment()).length);
		expect(text).toContain('exif:GPSLatitude="        "');
		expect(text).toContain('drone-dji:GpsLongitude="       "');
		expect(text).toContain("<exif:GPSLongitude>      </exif:GPSLongitude>");
		expect(text).toContain('aux:SerialNumber="     "');
		expect(text).toContain("<mwg-rs:Name>     </mwg-rs:Name>");
		expect(text).toContain("<rdf:Bag><rdf:li>   </rdf:li></rdf:Bag>");
		expect(text).toContain('photoshop:City="      "');
		expect(text).toContain(
			'<rdf:li rdf:about="a>b" Iptc4xmpExt:Sublocation="              "/>',
		);
		expect(text).not.toContain("Bob");
		expect(text).toContain("<rdf:li>Sunset</rdf:li>");
		expect(text).toContain("<rdf:li>Places|Beach</rdf:li>");
		expect(text).toContain('xmp:CreateDate="2024-05-01T10:00:00"');
		expect(text).toContain('dc:creator="Will"');
	});

	it("blanks EXIF serial numbers, and dates when asked, keeping text's closing null", async () => {
		const file = jpeg(segment(0xe1, concat(ascii("Exif\0\0"), datedTiff())));

		const kept = await strip(file);
		const removed = await strip(file, { ...DEFAULTS, dateTaken: "remove" });

		expect(kept.text).not.toContain("SN123");
		expect(kept.text).toContain("2024:05:01 10:00:00");
		expect(removed.text).not.toContain("2024");
		expect(removed.text).toContain(`${" ".repeat(19)}\0`);
	});

	it("ignores a stale next-IFD offset rather than skipping the values after it", async () => {
		const tiff = datedTiff();
		//* IFD0's next-IFD offset, after its two entries, pointing at the first date's text
		new DataView(tiff.buffer).setUint32(34, 68, true);

		const { text } = await strip(
			jpeg(segment(0xe1, concat(ascii("Exif\0\0"), tiff))),
			{ ...DEFAULTS, dateTaken: "remove" },
		);

		expect(text).not.toContain("2024");
	});

	it("leaves a value pointing into the header alone, as only broken files have one", async () => {
		const tiff = datedTiff();
		//* the serial number's offset, in its entry at 52
		new DataView(tiff.buffer).setUint32(60, 0, true);

		const { result, original } = await strip(
			jpeg(segment(0xe1, concat(ascii("Exif\0\0"), tiff))),
		);

		expect(result).toBe(original);
	});

	it("blanks IPTC-IIM place names, keywords naming tagged people, and dates when asked", async () => {
		const dataset = (number: number, value: string) =>
			concat(bytes(0x1c, 2, number), u16(value.length), ascii(value));
		const iim = concat(
			dataset(25, "Bob"),
			dataset(25, "People.Bob"),
			dataset(25, "Seaside"),
			dataset(55, "20240501"),
			dataset(60, "100000+0100"),
			dataset(80, "Byline"),
			dataset(90, "London"),
		);
		//* "8BIM", the IPTC resource's ID, an empty padded name, then its size and data
		const file = jpeg(
			xmpSegment(),
			segment(
				0xed,
				concat(
					ascii("Photoshop 3.0\0"),
					ascii("8BIM"),
					u16(0x0404),
					bytes(0, 0),
					u32(iim.length),
					iim,
				),
			),
		);

		const kept = await strip(file);
		const removed = await strip(file, { ...DEFAULTS, dateTaken: "remove" });

		expect(kept.text).toContain("20240501");
		expect(kept.text).not.toContain("London");
		expect(kept.text).not.toContain("Bob");
		expect(kept.text).toContain("Seaside");
		expect(removed.text).not.toContain("20240501");
		expect(removed.text).not.toContain("100000");
		expect(removed.text).toContain("Byline");
	});

	it("gives back the same file when every setting keeps", async () => {
		const { result, original } = await strip(
			jpeg(exifSegment(), xmpSegment()),
			{
				location: "keep",
				serialNumbers: "keep",
				dateTaken: "keep",
				people: "keep",
			},
		);
		expect(result).toBe(original);
	});

	it("blanks the location in a secondary image, such as a gain map", async () => {
		const secondary = jpeg(exifSegment());
		const primary = jpeg(mpf(0));
		//* SOI, the APP2 marker and length, then "MPF\0" come before the TIFF header
		const file = concat(jpeg(mpf(primary.length - 10)), secondary);

		const { stripped } = await strip(file);

		expectBlankedGps(stripped.subarray(primary.length + 12));
	});

	it("gives back the same file when there's nothing to remove", async () => {
		const { result, original } = await strip(
			jpeg(segment(0xe1, ascii("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"))),
		);
		expect(result).toBe(original);
	});
});

// ----------------------------------------
// HEIC
const box = (type: string, ...content: Uint8Array[]) => {
	const body = concat(...content);
	return concat(u32(body.length + 8), ascii(type), body);
};
const fullBox = (type: string, version: number, ...content: Uint8Array[]) =>
	box(type, bytes(version, 0, 0, 0), ...content);

describe("removeMetadata in HEIC files", () => {
	it("blanks the location in the EXIF and XMP items that iloc points to", async () => {
		//* the EXIF item starts with the offset of its TIFF header, past "Exif\0\0"
		const exif = concat(u32(6), ascii("Exif\0\0"), exifTiff());
		const xmp = ascii(XMP);
		const build = (exifOffset: number) =>
			concat(
				box("ftyp", ascii("heic"), u32(0), ascii("mif1heic")),
				fullBox(
					"meta",
					0,
					fullBox(
						"iinf",
						0,
						u16(2),
						fullBox("infe", 2, u16(1), u16(0), ascii("Exif")),
						//* an empty item name, then the content type
						fullBox(
							"infe",
							2,
							u16(2),
							u16(0),
							ascii("mime\0application/rdf+xml\0"),
						),
					),
					//* version 1: 4-byte offsets and lengths, no base offsets, construction method 0
					fullBox(
						"iloc",
						1,
						bytes(0x44, 0x00),
						u16(2),
						concat(u16(1), u16(0), u16(0), u16(1)),
						concat(u32(exifOffset), u32(exif.length)),
						concat(u16(2), u16(0), u16(0), u16(1)),
						concat(u32(exifOffset + exif.length), u32(xmp.length)),
					),
				),
				box("mdat", exif, xmp),
			);
		const exifOffset = build(0).length - exif.length - xmp.length;

		const { stripped, text } = await strip(build(exifOffset));

		expectBlankedGps(stripped.subarray(exifOffset + 10));
		expect(text).toContain('exif:GPSLatitude="        "');
		expect(text).toContain('dc:creator="Will"');
	});
});

// ----------------------------------------
// Videos
/** A movie box after its media data, with a location and recording date in each place phones write them. */
const movie = () => {
	const keys = [
		"com.apple.quicktime.make",
		"com.apple.quicktime.location.ISO6709",
		"com.apple.quicktime.creationdate",
	];
	return concat(
		box("ftyp", ascii("qt  "), u32(0), ascii("qt  ")),
		box("mdat", new Uint8Array(128 * 1024)),
		box(
			"moov",
			//* creation and modification times, then the rest of the header
			fullBox("mvhd", 0, u32(0x7e000000), u32(0x7e000000), new Uint8Array(92)),
			box(
				"udta",
				box("©xyz", u16(18), u16(0x15c7), ascii("+51.5007-000.1246/")),
				box("©day", u16(20), u16(0x15c7), ascii("2024-05-01T10:00:00Z")),
				fullBox("loci", 0, u16(0x15c7), ascii("Home\0"), new Uint8Array(13)),
			),
			box(
				"meta",
				box("hdlr", new Uint8Array(24)),
				fullBox(
					"keys",
					0,
					u32(keys.length),
					...keys.map((key) =>
						concat(u32(key.length + 8), ascii("mdta"), ascii(key)),
					),
				),
				box(
					"ilst",
					box("\0\0\0\x01", box("data", u32(1), u32(0), ascii("Apple"))),
					box(
						"\0\0\0\x02",
						box("data", u32(1), u32(0), ascii("+51.5007-000.1246/")),
					),
					box(
						"\0\0\0\x03",
						box("data", u32(1), u32(0), ascii("2024-05-01T10:00:00+0100")),
					),
				),
			),
		),
	);
};

/** The creation time in a file's movie header. */
const movieCreated = (file: Uint8Array) =>
	new DataView(file.buffer).getUint32(latin1.decode(file).indexOf("mvhd") + 8);

describe("removeMetadata in videos", () => {
	it("blanks QuickTime, 3GPP and Apple location in a movie box written after the media data", async () => {
		const { stripped, text } = await strip(movie());

		expect(stripped.length).toBe(movie().length);
		expect(text).not.toContain("+51.5007");
		expect(text).not.toContain("loci");
		expect(text).not.toContain("Home");
		expect(text).toContain("Apple");
		expect(text).toContain("2024-05-01");
		expect(movieCreated(stripped)).toBe(0x7e000000);
	});

	it("blanks recording dates and header times when asked", async () => {
		const { stripped, text } = await strip(movie(), {
			...DEFAULTS,
			dateTaken: "remove",
		});

		expect(text).not.toContain("2024-05-01");
		expect(movieCreated(stripped)).toBe(0);
	});

	it("gives back the same file once it's already clean", async () => {
		const { stripped } = await strip(movie());
		const { result, original } = await strip(stripped);
		expect(result).toBe(original);
	});
});

/** Samsung's trailer: blocks of a type, name and data, an index listing them, then its length and "SEFT". */
const samsungTrailer = (
	...blocks: Array<{ type: number; name: string; data: Uint8Array }>
) => {
	//* each block's type after 2 zero bytes, as the index's entries start too
	const typeOf = (type: number) => bytes(0, 0, type & 0xff, type >> 8);
	const parts = blocks.map(({ type, name, data }) =>
		concat(typeOf(type), u32(name.length, true), ascii(name), data),
	);
	let distance = parts.reduce((total, part) => total + part.length, 0);
	//* each entry says how far before the index its block starts, then the block's size
	const entries = parts.map((part, index) => {
		const entry = concat(
			typeOf(blocks[index]?.type ?? 0),
			u32(distance, true),
			u32(part.length, true),
		);
		distance -= part.length;
		return entry;
	});
	const index = concat(
		ascii("SEFH"),
		u32(101, true),
		u32(blocks.length, true),
		...entries,
	);
	return concat(...parts, index, u32(index.length, true), ascii("SEFT"));
};

describe("removeMetadata in Motion Photos", () => {
	it("blanks the video Google's XMP lists as the last part of a JPEG", async () => {
		const video = movie();
		const xmp = [
			"<Container:Directory><rdf:Seq>",
			'<rdf:li rdf:parseType="Resource"><Container:Item Item:Semantic="Primary" Item:Mime="image/jpeg"/></rdf:li>',
			`<rdf:li rdf:parseType="Resource"><Container:Item rdf:parseType="Resource"><Item:Semantic>MotionPhoto</Item:Semantic><Item:Length>${video.length}</Item:Length></Container:Item></rdf:li>`,
			"</rdf:Seq></Container:Directory>",
		].join("");
		const photo = jpeg(
			segment(0xe1, ascii(`http://ns.adobe.com/xap/1.0/\0${xmp}`)),
		);

		const { text } = await strip(concat(photo, video));

		expect(text).not.toContain("+51.5007");
	});

	it("blanks the video Samsung's trailer lists, when Google's XMP points elsewhere, and its capture time and country when asked", async () => {
		const video = movie();
		const photo = jpeg(
			segment(
				0xe1,
				ascii(
					`http://ns.adobe.com/xap/1.0/\0<rdf:Description GCamera:MicroVideoOffset="${video.length}"/>`,
				),
			),
		);

		const trailer = samsungTrailer(
			{ type: 0x0a01, name: "Image_UTC_Data", data: ascii("1714557600000") },
			{ type: 0x0aa1, name: "MCC_Data", data: ascii("234") },
			{ type: 0x0a30, name: "MotionPhoto_Data", data: video },
		);

		const kept = await strip(concat(photo, trailer));
		const removed = await strip(concat(photo, trailer), {
			...DEFAULTS,
			dateTaken: "remove",
		});

		expect(kept.text).not.toContain("+51.5007");
		expect(kept.text).toContain("Image_UTC_Data1714557600000");
		expect(kept.text).toContain("MCC_Data   ");
		expect(removed.text).toContain(`Image_UTC_Data${" ".repeat(13)}`);
	});

	it("blanks the video a HEIC keeps in its mpvd box", async () => {
		const file = concat(
			box("ftyp", ascii("heic"), u32(0), ascii("mif1heic")),
			box("mpvd", movie()),
		);

		const { text } = await strip(file);

		expect(text).not.toContain("+51.5007");
	});
});

// ----------------------------------------
// PNG and WebP
const pngChunk = (type: string, data: Uint8Array) => {
	const typeAndData = concat(ascii(type), data);
	return concat(u32(data.length), typeAndData, u32(crc32(typeAndData)));
};
const png = (...chunks: Uint8Array[]) =>
	concat(
		ascii("\x89PNG\r\n\x1a\n"),
		pngChunk("IHDR", new Uint8Array(13)),
		...chunks,
		pngChunk("IDAT", new Uint8Array(8)),
		pngChunk("IEND", new Uint8Array()),
	);
/** Whether each of a PNG's chunks still matches its CRC. */
const pngCrcsMatch = (file: Uint8Array) => {
	const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
	let offset = 8;
	while (offset < file.length) {
		const length = view.getUint32(offset);
		const typeAndData = file.subarray(offset + 4, offset + 8 + length);
		if (crc32(typeAndData) !== view.getUint32(offset + 8 + length)) {
			return false;
		}
		offset += 12 + length;
	}
	return true;
};
const webpChunk = (type: string, data: Uint8Array) =>
	concat(
		ascii(type),
		u32(data.length, true),
		data,
		data.length % 2 ? bytes(0) : bytes(),
	);

describe("removeMetadata in PNGs and WebPs", () => {
	it("blanks a PNG's eXIf chunk and XMP, giving each a new CRC", async () => {
		const file = png(
			pngChunk("eXIf", exifTiff()),
			//* the keyword, compression flag and method, then empty language and translated keyword
			pngChunk(
				"iTXt",
				concat(ascii("XML:com.adobe.xmp\0\0\0\0\0"), ascii(XMP)),
			),
		);

		const { stripped, text } = await strip(file);

		//* the signature, the IHDR chunk, then the eXIf chunk's length and type
		expectBlankedGps(stripped.subarray(41, 133));
		expect(text).toContain('exif:GPSLatitude="        "');
		expect(pngCrcsMatch(stripped)).toBe(true);
	});

	it("skips compressed XMP and hex profiles whole when they hold anything removed", async () => {
		const tiff = exifTiff();
		const hex = Array.from(tiff, (byte) =>
			byte.toString(16).padStart(2, "0"),
		).join("");
		const profile = `\nexif\n${String(tiff.length).padStart(8)}\n${hex}\n`;
		const file = png(
			//* the keyword, then the compression method
			pngChunk(
				"zTXt",
				concat(ascii("Raw profile type exif\0\0"), deflateSync(ascii(profile))),
			),
			//* the keyword, the compression flag and method, then empty language and translated keyword
			pngChunk(
				"iTXt",
				concat(ascii("XML:com.adobe.xmp\0\x01\0\0\0"), deflateSync(ascii(XMP))),
			),
			pngChunk("tEXt", ascii("Comment\0Kept")),
			pngChunk("tEXt", ascii("toString\0Kept")),
		);

		const { stripped, text } = await strip(file);

		expect(stripped.length).toBe(file.length);
		expect(text.match(/skIp/g)).toHaveLength(2);
		expect(text).not.toContain("Raw profile type exif");
		expect(text).toContain("Comment\0Kept");
		expect(text).toContain("toString\0Kept");
		expect(pngCrcsMatch(stripped)).toBe(true);
	});

	it("blanks a WebP's EXIF and XMP chunks", async () => {
		const chunks = concat(
			ascii("WEBP"),
			webpChunk("VP8X", new Uint8Array(10)),
			webpChunk("VP8 ", new Uint8Array(10)),
			webpChunk("EXIF", concat(ascii("Exif\0\0"), exifTiff())),
			webpChunk("XMP ", ascii(XMP)),
		);
		const file = concat(ascii("RIFF"), u32(chunks.length, true), chunks);

		const { stripped, text } = await strip(file);

		//* the RIFF header, the VP8X and VP8 chunks, the EXIF chunk's header, then "Exif\0\0"
		expectBlankedGps(stripped.subarray(62, 154));
		expect(text).toContain('exif:GPSLatitude="        "');
	});
});

describe("removeMetadata in other files", () => {
	it("gives back the same file", async () => {
		const { result, original } = await strip(ascii("PK\x03\x04 not media"));
		expect(result).toBe(original);
	});
});
