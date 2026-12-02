import { startsWith, toView } from "./bytes";
import type { SamsungBlock } from "./samsung-trailer";
import type { ReadBytes } from "./types";

/** Google's older Motion Photo XMP: how far from the end of the file the video starts. */
const MICRO_VIDEO_OFFSET = /GCamera:MicroVideoOffset(?:\s*=\s*["']|>)\s*(\d+)/;
/** List item in Google's Motion Photo parts directory. */
const LIST_ITEM = /<rdf:li\b[\s\S]*?<\/rdf:li>/g;
/** Marks the video part, which comes last. */
const MOTION_PHOTO_SEMANTIC = /Item:Semantic(?:\s*=\s*["']|>)\s*MotionPhoto\b/;
const ITEM_LENGTH = /Item:Length(?:\s*=\s*["']|>)\s*(\d+)/;
/** The type of Samsung's trailer block holding the video, named "MotionPhoto_Data". */
const SAMSUNG_VIDEO_BLOCK = 0x0a30;
/** A 12-byte video block starting with this points to the video instead of holding it. */
const SAMSUNG_VIDEO_POINTER = "mpv2";

/** Reads Google's video offset from the parts list or legacy XMP field. */
const findGoogleVideos = (xmp: string, size: number): number[] => {
	const item = [...xmp.matchAll(LIST_ITEM)].find(([text]) =>
		MOTION_PHOTO_SEMANTIC.test(text),
	);
	const lengths = [
		item?.[0].match(ITEM_LENGTH)?.[1],
		xmp.match(MICRO_VIDEO_OFFSET)?.[1],
	];
	return lengths.flatMap((length) =>
		length === undefined ? [] : [size - Number(length)],
	);
};

const findSamsungVideo = async (read: ReadBytes, samsung: SamsungBlock[]) => {
	const video = samsung.find((block) => block.type === SAMSUNG_VIDEO_BLOCK);
	if (!video || video.end - video.start !== 12) return video?.start ?? null;

	//* a pointer holds the video's absolute offset and size, big-endian
	const pointer = await read(video.start, 12);
	return startsWith(pointer, SAMSUNG_VIDEO_POINTER)
		? toView(pointer).getUint32(4)
		: video.start;
};

/** Returns the first candidate with an `ftyp` header, checking Google XMP before Samsung's trailer. */
const findMotionVideo = async (
	read: ReadBytes,
	size: number,
	/** The primary image's XMP, or an empty string. */
	xmp: string,
	samsung: SamsungBlock[],
): Promise<number | null> => {
	const candidates = [
		...findGoogleVideos(xmp, size),
		await findSamsungVideo(read, samsung),
	];
	for (const start of candidates) {
		if (start === null || start <= 0 || start + 8 > size) continue;
		if (startsWith(await read(start, 8), "ftyp", 4)) return start;
	}

	return null;
};

export default findMotionVideo;
