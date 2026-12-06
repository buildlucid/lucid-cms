import { crc32 } from "node:zlib";
import constants from "../../../constants/constants.js";

const HASH_LENGTH = 8;

const crc32Hex = (value: string): string => {
	return (crc32(value) >>> 0).toString(16).padStart(HASH_LENGTH, "0");
};

const byteLength = (value: string): number => Buffer.byteLength(value, "utf8");

/** Shortens names to the database limit, appending a hash of the full name. */
const toSafeTableName = (name: string, limit: number | null) => {
	if (limit === null || limit === undefined || !Number.isFinite(limit)) {
		return {
			name,
			rawName: name,
		};
	}
	const effectiveLimit = Math.max(limit, constants.db.minTableNameByteLimit);
	if (byteLength(name) <= effectiveLimit) {
		return {
			name,
			rawName: name,
		};
	}

	const hash = crc32Hex(name);
	const segments = name.split(constants.db.nameSeparator);
	const suffix = `_${hash}`;
	// Keep the first sections stable. For relation tables this preserves:
	// lucid_document__{collection}__{scope}__{relation-separator}
	// and only hashes what's after it.
	if (segments.length > 4) {
		const stablePrefix = segments.slice(0, 4).join(constants.db.nameSeparator);
		const candidate = `${stablePrefix}${suffix}`;
		if (byteLength(candidate) <= effectiveLimit) {
			return {
				name: candidate,
				rawName: name,
			};
		}
	}

	// Otherwise keep as much of the start as fits. Brick tables still have three sections, as
	// collection keys leave room for part of the brick key.
	const maxPrefixBytes = effectiveLimit - byteLength(suffix);
	let truncated = "";
	for (const char of name) {
		const candidate = `${truncated}${char}`;
		if (byteLength(candidate) > maxPrefixBytes) break;
		truncated = candidate;
	}

	return {
		//* trailing underscores are dropped so the hash never reads as another section
		name: `${truncated.replace(/_+$/, "")}${suffix}`,
		rawName: name,
	};
};

export default toSafeTableName;
