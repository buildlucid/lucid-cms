import { describe, expect, it } from "vitest";
import toneMapPixels from "./tone-map-pixels.js";

/** The 16-bit PQ value for a luminance in nits (SMPTE ST 2084). */
const pq = (nits: number) => {
	const light = (nits / 10000) ** (2610 / 16384);
	const signal =
		((3424 / 4096 + (2413 / 4096) * 32 * light) /
			(1 + (2392 / 4096) * 32 * light)) **
		((2523 / 4096) * 128);
	return Math.round(signal * 65535);
};
/** HLG's signal for SDR white (ITU-R BT.2408). */
const HLG_REFERENCE_WHITE = Math.round(0.75 * 65535);

const grey = (value: number, transfer: "pq" | "hlg") =>
	toneMapPixels({
		pixels: new Uint16Array([value, value, value]),
		channels: 3,
		transfer,
	})[0];

describe("toneMapPixels", () => {
	it("keeps tones below SDR white as they are, and rolls white and highlights off without clipping", () => {
		//* 100 nits is about half of SDR white's 203, which sRGB encodes as 186
		expect(grey(pq(100), "pq")).toBe(186);
		expect(grey(pq(203), "pq")).toBe(240);
		expect(grey(HLG_REFERENCE_WHITE, "hlg")).toBe(240);
		expect(grey(pq(0), "pq")).toBe(0);
		expect(grey(pq(1000), "pq")).toBeGreaterThan(250);
	});

	it("keeps a colour's hue as its highlights roll off", () => {
		const [red = 0, green = 0, blue = 0] = toneMapPixels({
			pixels: new Uint16Array([pq(1000), pq(500), 0]),
			channels: 3,
			transfer: "pq",
		});
		expect(red).toBeGreaterThan(green);
		expect(green).toBeGreaterThan(blue);
		expect(red).toBeLessThan(255);
	});

	it("passes alpha through", () => {
		const pixels = toneMapPixels({
			pixels: new Uint16Array([pq(100), pq(100), pq(100), 0x8000]),
			channels: 4,
			transfer: "pq",
		});
		expect(pixels[3]).toBe(0x80);
	});
});
