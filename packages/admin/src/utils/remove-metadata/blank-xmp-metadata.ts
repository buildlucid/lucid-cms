import { latin1 } from "./bytes";
import removedKinds from "./removed-kinds";
import type { MetadataSettings } from "./types";
import {
	findTaggedPeople,
	findXmpValues,
	isPersonKeyword,
	type Range,
	XMP_PROPERTIES,
} from "./xmp";

/** Keyword lists that may repeat tagged people's names. */
const KEYWORDS =
	/<(dc:subject|lr:hierarchicalSubject|digiKam:TagsList|MicrosoftPhoto:LastKeywordXMP|mediapro:CatalogSets)\b[^>]*>([\s\S]*?)<\/\1>/dg;
const LIST_ITEM = /<rdf:li\b[^>]*>([^<]*)<\/rdf:li>/dg;

/** Keywords naming someone tagged in the photo. */
const findPersonKeywords = (
	text: string,
	people: ReadonlySet<string>,
): Range[] => {
	if (people.size === 0) return [];

	return [...text.matchAll(KEYWORDS)].flatMap((list) => {
		const [start, end] = list.indices?.[2] ?? [0, 0];
		const items = [...text.slice(start, end).matchAll(LIST_ITEM)];
		return items.flatMap((item): Range[] => {
			const [itemStart, itemEnd] = item.indices?.[1] ?? [0, 0];
			return isPersonKeyword(item[1] ?? "", people)
				? [[start + itemStart, start + itemEnd]]
				: [];
		});
	});
};

/** Blanks text while preserving tags, including quoted values that contain `>`. */
const blankText = (xmp: Uint8Array, [start, end]: Range): boolean => {
	let changed = false;
	let inTag = false;
	let quote = 0;
	for (let index = start; index < end; index++) {
		const byte = xmp[index];
		if (quote !== 0) {
			if (byte === quote) quote = 0;
		} else if (inTag) {
			if (byte === 0x22 || byte === 0x27) {
				quote = byte;
			} else if (byte === 0x3e) {
				inTag = false;
			}
		} else if (byte === 0x3c) {
			inTag = true;
		} else if (byte !== 0x20) {
			xmp[index] = 0x20;
			changed = true;
		}
	}

	return changed;
};

/**
 * Blanks selected XMP values and tagged-person keywords in place, preserving the packet's length and
 * XML structure.
 */
const blankXmpMetadata = (
	xmp: Uint8Array,
	settings: MetadataSettings,
): boolean => {
	const kinds = removedKinds(settings);
	if (kinds.length === 0) return false;

	const text = latin1.decode(xmp);
	const ranges = [
		...findXmpValues(text, kinds.map((kind) => XMP_PROPERTIES[kind]).join("|")),
		...(settings.people === "remove"
			? findPersonKeywords(text, findTaggedPeople(text))
			: []),
	];

	let changed = false;
	for (const range of ranges) {
		if (blankText(xmp, range)) changed = true;
	}

	return changed;
};

export default blankXmpMetadata;
