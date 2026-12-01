import type { Sharp } from "sharp";
import toneMapPixels, { type ToneMappedHdr } from "./tone-map-pixels.js";

/**
 * Tone-maps resized PQ or HLG samples from 16-bit HDR to SDR before encoding.
 */
const encodeToneMapped = async (
	transform: Sharp,
	props: {
		transfer: ToneMappedHdr;
		format: Parameters<Sharp["toFormat"]>[0];
		quality: number | undefined;
	},
) => {
	const { default: sharp } = await import("sharp");
	const { data, info } = await transform
		.toColourspace("rgb16")
		.raw({ depth: "ushort" })
		.toBuffer({ resolveWithObject: true });
	if (info.channels !== 3 && info.channels !== 4) {
		throw new Error(`Expected RGB samples, but got ${info.channels} channels.`);
	}

	//* a 16-bit view needs an even byte offset
	const samples = data.byteOffset % 2 === 0 ? data : Buffer.from(data);
	const pixels = new Uint16Array(
		samples.buffer,
		samples.byteOffset,
		samples.byteLength / 2,
	);

	return sharp(
		toneMapPixels({
			pixels,
			channels: info.channels,
			transfer: props.transfer,
		}),
		{
			raw: { width: info.width, height: info.height, channels: info.channels },
		},
	)
		.toFormat(props.format, { quality: props.quality })
		.toBuffer({ resolveWithObject: true });
};

export default encodeToneMapped;
