import type { MediaHdr } from "../../types/response.js";
import detectHeifHdr from "./detect-heif-hdr.js";
import detectJpegHdr from "./detect-jpeg-hdr.js";
import detectPngHdr from "./detect-png-hdr.js";
import type { ReadBytes } from "./types.js";

const detectors: Partial<
	Record<string, (read: ReadBytes) => Promise<MediaHdr | null>>
> = {
	"image/jpeg": detectJpegHdr,
	"image/avif": detectHeifHdr,
	"image/heic": detectHeifHdr,
	"image/heif": detectHeifHdr,
	"image/png": detectPngHdr,
	"image/apng": detectPngHdr,
};

/**
 * Detects HDR from image metadata. Returns null for unknown formats or encodings.
 */
const detectHdr = async (props: {
	mimeType: string;
	read: ReadBytes;
}): Promise<MediaHdr | null> => {
	const detect = detectors[props.mimeType];
	return detect ? detect(props.read) : null;
};

export default detectHdr;
