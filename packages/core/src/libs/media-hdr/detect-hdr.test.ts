import { expect, test } from "vitest";
import detectHdr from "./detect-hdr.js";

const ascii = (text: string) => new TextEncoder().encode(text);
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
const u32 = (value: number) => {
	const result = new Uint8Array(4);
	new DataView(result.buffer).setUint32(0, value);
	return result;
};

const detect = (mimeType: string, file: Uint8Array) =>
	detectHdr({
		mimeType,
		read: async (start, length) => file.subarray(start, start + length),
	});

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
const xmp = (namespace: string) =>
	segment(
		0xe1,
		ascii(
			`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><rdf:Description xmlns:gm="${namespace}"/></x:xmpmeta>`,
		),
	);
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
const multiPicture = (secondary: Uint8Array) => {
	const primary = jpeg(mpf(0));
	//* SOI, the APP2 marker and length, then "MPF\0" come before the TIFF header
	return concat(jpeg(mpf(primary.length - 10)), secondary);
};

const ULTRA_HDR = "http://ns.adobe.com/hdr-gain-map/1.0/";
const APPLE = "http://ns.apple.com/HDRGainMap/1.0/";
const isoGainMap = segment(0xe2, ascii("urn:iso:std:iso:ts:21496:-1\0\0\0"));

test("finds Ultra HDR, ISO 21496-1 and Apple gain maps from the gain map image the MPF index lists", async () => {
	expect(await detect("image/jpeg", multiPicture(jpeg(xmp(ULTRA_HDR))))).toBe(
		"gain-map",
	);
	expect(await detect("image/jpeg", multiPicture(jpeg(isoGainMap)))).toBe(
		"gain-map",
	);
	expect(await detect("image/jpeg", multiPicture(jpeg(xmp(APPLE))))).toBe(
		"gain-map",
	);
	expect(await detect("image/jpeg", multiPicture(jpeg()))).toBeNull();
});

test("doesn't trust gain map metadata left behind once the gain map image is gone", async () => {
	expect(
		await detect("image/jpeg", jpeg(xmp(ULTRA_HDR), isoGainMap)),
	).toBeNull();
});

// ----------------------------------------
// HEIF
const box = (type: string, ...content: Uint8Array[]) => {
	const body = concat(...content);
	return concat(u32(body.length + 8), ascii(type), body);
};
const fullBox = (type: string, ...content: Uint8Array[]) =>
	box(type, bytes(0, 0, 0, 0), ...content);
const ftyp = box("ftyp", ascii("avif"), u32(0), ascii("mif1avif"));
const nclx = (transfer: number) =>
	box("colr", ascii("nclx"), u16(9), u16(transfer), u16(9), bytes(0x80));
/** Item properties, then the 1-based property indexes of items 1, 2 and so on. */
const properties = (children: Uint8Array[], ...associations: number[][]) =>
	box(
		"iprp",
		box("ipco", ...children),
		fullBox(
			"ipma",
			u32(associations.length),
			...associations.map((indexes, item) =>
				concat(u16(item + 1), bytes(indexes.length, ...indexes)),
			),
		),
	);
const items = (...types: string[]) =>
	fullBox(
		"iinf",
		u16(types.length),
		...types.map((type, index) =>
			box("infe", bytes(2, 0, 0, 0), u16(index + 1), u16(0), ascii(type)),
		),
	);
const primaryItem = fullBox("pitm", u16(1));
const heif = (...meta: Uint8Array[]) =>
	concat(
		ftyp,
		fullBox("meta", primaryItem, ...meta),
		box("mdat", new Uint8Array(16)),
	);
const appleGainMap = fullBox(
	"auxC",
	ascii("urn:com:apple:photo:2020:aux:hdrgainmap\0"),
);

test("reads PQ and HLG from the primary image's colour box", async () => {
	expect(await detect("image/avif", heif(properties([nclx(16)], [1])))).toBe(
		"pq",
	);
	expect(await detect("image/avif", heif(properties([nclx(18)], [1])))).toBe(
		"hlg",
	);
	expect(
		await detect("image/avif", heif(properties([nclx(13)], [1]))),
	).toBeNull();
	expect(
		await detect(
			"image/avif",
			heif(items("av01", "av01"), properties([nclx(13), nclx(16)], [1], [2])),
		),
	).toBeNull();
});

test("finds gain maps from ISO tmap items and Apple's auxiliary images, unless the primary image is HDR itself", async () => {
	expect(
		await detect(
			"image/avif",
			heif(items("av01", "tmap"), properties([nclx(13), nclx(16)], [1], [2])),
		),
	).toBe("gain-map");
	expect(
		await detect(
			"image/heic",
			heif(
				items("grid", "hvc1"),
				properties([nclx(13), appleGainMap], [1], [2]),
			),
		),
	).toBe("gain-map");
	expect(
		await detect(
			"image/avif",
			heif(items("av01", "tmap"), properties([nclx(16), nclx(13)], [1], [2])),
		),
	).toBe("pq");
});

test("finds the meta box when the image data comes first", async () => {
	const file = concat(
		ftyp,
		box("mdat", new Uint8Array(128 * 1024)),
		fullBox("meta", primaryItem, properties([nclx(16)], [1])),
	);
	expect(await detect("image/avif", file)).toBe("pq");
});

// ----------------------------------------
// PNG
const chunk = (type: string, data: Uint8Array) =>
	concat(u32(data.length), ascii(type), data, u32(0));
const png = (...chunks: Uint8Array[]) =>
	concat(
		bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
		chunk("IHDR", new Uint8Array(13)),
		...chunks,
		chunk("IEND", new Uint8Array()),
	);

test("reads PQ and HLG from a PNG cICP chunk before the image data", async () => {
	expect(
		await detect("image/png", png(chunk("cICP", bytes(9, 16, 0, 1)))),
	).toBe("pq");
	expect(
		await detect("image/png", png(chunk("cICP", bytes(9, 18, 0, 1)))),
	).toBe("hlg");
	expect(
		await detect(
			"image/png",
			png(
				chunk("iCCP", new Uint8Array(128 * 1024)),
				chunk("cICP", bytes(9, 16, 0, 1)),
			),
		),
	).toBe("pq");
	expect(
		await detect(
			"image/png",
			png(chunk("IDAT", new Uint8Array(4)), chunk("cICP", bytes(9, 16, 0, 1))),
		),
	).toBeNull();
});

test("treats other formats and truncated files as SDR", async () => {
	expect(
		await detect("image/webp", heif(properties([nclx(16)], [1]))),
	).toBeNull();
	expect(
		await detect(
			"image/jpeg",
			multiPicture(jpeg(xmp(ULTRA_HDR))).subarray(0, 20),
		),
	).toBeNull();
	expect(
		await detect(
			"image/avif",
			heif(properties([nclx(16)], [1])).subarray(0, 40),
		),
	).toBeNull();
});
