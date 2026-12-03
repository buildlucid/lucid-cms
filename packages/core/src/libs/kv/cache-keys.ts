import type { MediaGenerationType } from "../../types/response.js";

const HTTP_STATIC_PREFIX = "http:static:";

const cacheKeys = {
	/**
	 * Generate cache keys for collection schema + migration metadata.
	 */
	collection: {
		schema: (collectionKey: string) => `collection:schema:${collectionKey}`,
	},
	ai: {
		agentModels: "ai:agent-models",
		textModels: "ai:text-models",
		mediaModels: (type: MediaGenerationType) => `ai:media-models:${type}`,
	},
	/**
	 * Generate cache keys for rate limiting (used by rate limiter middleware)
	 */
	rateLimit: {
		ip: (ip: string) => `rate-limit:ip:${ip}`,
		user: (userId: string | number) => `rate-limit:user:${userId}`,
		client: (clientId: string | number) => `rate-limit:client:${clientId}`,
		record: (key: string) => `rate-limit:record:${key}`,
	},
	/**
	 * Generate cache keys for authentication
	 */
	auth: {
		user: (userId: string | number, namespaceToken: string) =>
			`auth:user:${namespaceToken}:${userId}`,
	},
	/**
	 * Generate keys for the diagnostics KV check probes and update checks.
	 */
	diagnostics: {
		probe: (id: string) => `diagnostics:probe:${id}`,
		/** A package's latest version on npm, for update checks. */
		latestPackage: (name: string) => `diagnostics:latest-package:${name}`,
	},
	/**
	 * Generate namespace keys for token-based invalidation/versioning.
	 */
	namespace: {
		token: (namespace: string) => `_namespace:${namespace}`,
	},
	/**
	 * Generate cache keys for HTTP responses (used by cache middleware)
	 */
	http: {
		response: (hash: string) => `http:${hash}`,
		tags: {
			contentLocales: "content-locales",
			contentMedia: "content-media",
			contentMediaSingle: (id: string | number) => `content-media:${id}`,
			contentDocuments: "content-documents",
			contentDocumentsCollection: (collectionKey: string) =>
				`content-documents:${collectionKey}`,
			contentDocumentsVersion: (collectionKey: string, version: string) =>
				`content-documents:${collectionKey}:${version}`,
			contentDocumentsEveryVersion: (collectionKey: string) =>
				`content-documents-every-version:${collectionKey}`,
			contentUsers: "content-users",
		},
		static: {
			contentLocales: `${HTTP_STATIC_PREFIX}content-locales`,
		},
	},
	/**
	 * Tags the shared caches in front of Lucid keep responses under, which purges name.
	 */
	sharedCache: {
		/** Every media file, for purges too large to name each media item. */
		media: "media",
		/** One media item's files, which its crops and poster also carry. */
		mediaSingle: (id: number) => `media-${id}`,
	},
} as const;

type HttpStaticValue<T> = T extends (...args: infer _A) => infer R ? R : T;

export type HttpStaticValues = {
	[K in keyof typeof cacheKeys.http.static]: HttpStaticValue<
		(typeof cacheKeys.http.static)[K]
	>;
}[keyof typeof cacheKeys.http.static];

export default cacheKeys;
