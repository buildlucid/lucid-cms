import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/sharp";
export const ADAPTER_KEY = "sharp";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};
export const SUPPORTED_RUNTIME_ADAPTER_KEY = "node";
/** Largest original Sharp decodes, as decoding holds every pixel in memory. Larger originals are served as they are. */
export const MAX_SOURCE_PIXELS = 100_000_000;
/** Pixel limit for tone-mapping PQ and HLG from 16-bit samples. Larger originals are served unchanged. */
export const MAX_TONE_MAPPED_PIXELS = 50_000_000;
