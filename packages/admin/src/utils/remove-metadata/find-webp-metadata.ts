import blankExifMetadata from "./blank-exif-metadata";
import blankXmpMetadata from "./blank-xmp-metadata";
import { latin1, toView } from "./bytes";
import type { Blank, MetadataSettings, Patch, ReadBytes } from "./types";

/** "RIFF", the file's size, then "WEBP". */
const HEADER_BYTES = 12;
/** The chunks metadata is blanked in. */
const BLANKERS: Partial<Record<string, Blank>> = {
	EXIF: blankExifMetadata,
	"XMP ": blankXmpMetadata,
};

/** Reads WebP chunk headers and inspects only EXIF and XMP payloads. */
const findWebpMetadata = async (
	read: ReadBytes,
	size: number,
	settings: MetadataSettings,
): Promise<Patch[]> => {
	const patches: Patch[] = [];
	let offset = HEADER_BYTES;
	//* each chunk is its type, its data's little-endian size, then the data, padded to an even size
	while (offset + 8 <= size) {
		const header = await read(offset, 8);
		const length = toView(header).getUint32(4, true);
		const end = offset + 8 + length;
		if (end > size) break;

		const blank = BLANKERS[latin1.decode(header.subarray(0, 4))];
		if (blank) {
			const data = await read(offset + 8, length);
			if (blank(data, settings)) {
				patches.push({ offset: offset + 8, bytes: data });
			}
		}
		offset = end + (length % 2);
	}

	return patches;
};

export default findWebpMetadata;
