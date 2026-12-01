import { Readable } from "node:stream";
import type { MediaDeliveryProcessImageParams } from "@lucidcms/core/types";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import sharpMediaDeliveryAdapter from "./index.js";

const processImage = async (
	input: Buffer,
	params: Omit<MediaDeliveryProcessImageParams, "stream">,
) => {
	const process = sharpMediaDeliveryAdapter().processImage;
	if (!process) throw new Error("Expected image processing support");

	const result = await process({} as never, {
		stream: Readable.from(input),
		...params,
	});
	if (!result.processed) throw new Error("Expected a processed image");
	return result;
};

/** A 64 × 32 Ultra HDR JPEG with 4× SDR white and an EXIF orientation. */
const gainMapJpeg = async (orientation = 1) => {
	const width = 64;
	const height = 32;
	const light = Float32Array.from(
		{ length: width * height * 3 },
		(_, index) => ((index % (width * 3)) / (width * 3)) * 4,
	);
	const jpeg = await sharp(light, { raw: { width, height, channels: 3 } })
		.pipelineColourspace("scrgb")
		.toColourspace("scrgb")
		.withGainMap()
		.jpeg()
		.toBuffer();

	//* Set the little-endian orientation tag after Sharp writes the gain map's EXIF.
	const tag = jpeg.indexOf(
		Buffer.from([0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00]),
	);
	if (tag === -1) throw new Error("Expected an EXIF orientation tag");
	jpeg.writeUInt16LE(orientation, tag + 8);
	return jpeg;
};

describe("sharpMediaDeliveryAdapter", () => {
	it("auto-orients and applies explicit rotation before resizing", async () => {
		const input = await sharp({
			create: {
				width: 6,
				height: 4,
				channels: 3,
				background: "red",
			},
		})
			.png()
			.toBuffer();

		const result = await processImage(input, {
			options: { rotate: 90, format: "png" },
			hdr: null,
		});

		const metadata = await sharp(result.buffer).metadata();
		expect(metadata.width).toBe(4);
		expect(metadata.height).toBe(6);
	});

	it("names the original's format when the transform keeps it", async () => {
		const input = await sharp({
			create: { width: 6, height: 4, channels: 3, background: "red" },
		})
			.png()
			.toBuffer();

		const result = await processImage(input, {
			options: { width: 3 },
			hdr: null,
		});

		expect(result.mimeType).toBe("image/png");
		expect(result.extension).toBe("png");
	});

	it("keeps a JPEG's gain map when resizing it to another JPEG", async () => {
		const input = await gainMapJpeg();

		const resize = async (format?: "jpeg" | "webp") => {
			const result = await processImage(input, {
				options: { width: 32, format },
				hdr: "gain-map",
			});
			return sharp(result.buffer).metadata();
		};

		expect((await resize()).gainMap).toBeDefined();
		expect((await resize("jpeg")).gainMap).toBeDefined();
		expect((await resize("webp")).gainMap).toBeUndefined();
	});

	it("turns a gain map JPEG its EXIF says to, leaving the gain map out", async () => {
		//* Rotation fails for gain maps with Sharp's cache disabled.
		const input = await gainMapJpeg(6);

		const result = await processImage(input, {
			options: { width: 16 },
			hdr: "gain-map",
		});

		const metadata = await sharp(result.buffer).metadata();
		expect(metadata.gainMap).toBeUndefined();
		expect({ width: metadata.width, height: metadata.height }).toEqual({
			width: 16,
			height: 32,
		});
	});

	it("tone-maps PQ pixels rather than reading them as SDR", async () => {
		//* PQ's signal for 100 nits, about half of SDR white, which sRGB encodes as 186 (130 read as SDR)
		const signal = 33296;
		const input = await sharp(new Uint16Array(4 * 4 * 3).fill(signal), {
			raw: { width: 4, height: 4, channels: 3 },
		})
			.toColourspace("rgb16")
			.png()
			.toBuffer();

		const result = await processImage(input, {
			options: { width: 2 },
			hdr: "pq",
		});

		expect(result.mimeType).toBe("image/png");
		const pixels = await sharp(result.buffer).raw().toBuffer();
		expect(pixels[0]).toBeGreaterThanOrEqual(185);
		expect(pixels[0]).toBeLessThanOrEqual(187);
	});
});
