import { createHash } from "node:crypto";
import type {
	KvAdapterInstance,
	KvIncrementCapability,
	KvPrefix,
} from "./types.js";

export const HASH_PREFIX = "h:" as const;

type ResolveKeyOptions = {
	maxKeyBytes?: number;
	prefix?: KvPrefix;
};

type ParsedResolveKeyOptions = ResolveKeyOptions & {
	keyPrefix: string;
};

/**
 * Converts a `prefix` option into the literal key prefix stored in the backing KV, such as
 * `lucid:`, or an empty string when it is off.
 */
export const getKvPrefix = (prefix?: KvPrefix): string => {
	if (prefix === undefined || prefix === false) return "";

	if (prefix.length === 0) {
		throw new Error(
			"The KV prefix cannot be an empty string. Use false to turn it off.",
		);
	}

	return `${prefix}:`;
};

/**
 * Deterministically hash a key
 */
export const hashKey = (key: string): string =>
	`${HASH_PREFIX}${createHash("sha256").update(key).digest("base64url")}`;

const utf8ByteLength = (value: string): number => {
	if (typeof Buffer !== "undefined") return Buffer.byteLength(value, "utf8");
	return new globalThis.TextEncoder().encode(value).byteLength;
};

const parseResolveKeyOptions = (
	options?: number | ResolveKeyOptions,
): ParsedResolveKeyOptions => {
	const resolved =
		typeof options === "number" ? { maxKeyBytes: options } : (options ?? {});

	return {
		...resolved,
		keyPrefix: getKvPrefix(resolved.prefix),
	};
};

/**
 * Resolve the KV key
 */
export const resolveKey = (
	key: string,
	options?: {
		hash?: boolean;
	},
	resolveOptions?: number | ResolveKeyOptions,
): string => {
	const { maxKeyBytes, keyPrefix } = parseResolveKeyOptions(resolveOptions);
	const prefixedKey = `${keyPrefix}${key}`;

	const shouldHash =
		options?.hash ||
		(typeof maxKeyBytes === "number" &&
			maxKeyBytes > 0 &&
			utf8ByteLength(prefixedKey) > maxKeyBytes);

	const resolvedKey = shouldHash ? `${keyPrefix}${hashKey(key)}` : prefixedKey;

	if (
		typeof maxKeyBytes === "number" &&
		maxKeyBytes > 0 &&
		utf8ByteLength(resolvedKey) > maxKeyBytes
	) {
		throw new Error(
			`Resolved KV key exceeds the maximum size of ${maxKeyBytes} bytes. Use a shorter KV prefix.`,
		);
	}

	return resolvedKey;
};

/**
 * Type guard for adapters that provide provider-backed atomic increments.
 */
export const supportsKvIncrement = (
	adapter: KvAdapterInstance,
): adapter is KvAdapterInstance & KvIncrementCapability =>
	typeof adapter.increment === "function";
