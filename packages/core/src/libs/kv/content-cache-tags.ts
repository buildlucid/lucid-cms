import type CollectionDefinition from "../collection/definitions/collection/index.js";
import cacheKeys from "./cache-keys.js";

/** Columns every save writes to its document, whichever version it saves to. */
const sharedColumns = /\bupdated(?:At|By)\b/;

/** Store these tokens with cached output; a changed token invalidates that output. */
const contentCacheTags = {
	/** Rotates for every document change, for guards that only need to know content changed. */
	documents: cacheKeys.http.tags.contentDocuments,
	/** Rotates for changes to the collection's documents or their references. */
	collection: cacheKeys.http.tags.contentDocumentsCollection,
	/** Rotates for changes to one configured version of this collection, such as a draft save to latest. */
	version: cacheKeys.http.tags.contentDocumentsVersion,
	/** Rotates for changes to every version of this collection's documents, such as creates and deletes. */
	everyVersion: cacheKeys.http.tags.contentDocumentsEveryVersion,
	/**
	 * Uses version tags for configured versions. Unconfigured versions use global tags because
	 * reference changes do not rotate their tags. `meta` depends on all versions and authors, and
	 * `updatedAt`/`updatedBy` filters and sorts depend on writes to any version. Accepts toolkit
	 * inputs or raw query parameter names.
	 */
	read: (
		collections: readonly CollectionDefinition[],
		collectionKey: string,
		version: string,
		query?: { include?: readonly string[]; sort?: unknown; filter?: unknown },
	): string[] => {
		const configured =
			version === "latest" ||
			collections
				.find((collection) => collection.key === collectionKey)
				?.config.publishing?.environments?.some(
					(environment) => environment.key === version,
				) === true;
		if (!configured) {
			return [
				cacheKeys.http.tags.contentDocuments,
				cacheKeys.http.tags.contentMedia,
				cacheKeys.http.tags.contentUsers,
			];
		}
		if (query?.include?.includes("meta")) {
			return [
				cacheKeys.http.tags.contentDocumentsCollection(collectionKey),
				cacheKeys.http.tags.contentUsers,
			];
		}
		if (sharedColumns.test(JSON.stringify([query?.sort, query?.filter]))) {
			return [cacheKeys.http.tags.contentDocumentsCollection(collectionKey)];
		}

		return [
			cacheKeys.http.tags.contentDocumentsVersion(collectionKey, version),
			cacheKeys.http.tags.contentDocumentsEveryVersion(collectionKey),
		];
	},
	/** Rotates for changes to any media item. */
	media: cacheKeys.http.tags.contentMedia,
	/** Rotates for changes to any user, such as their name or picture. */
	users: cacheKeys.http.tags.contentUsers,
} as const;

export default contentCacheTags;
