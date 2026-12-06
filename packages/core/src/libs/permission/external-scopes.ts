import type { CustomExternalScopes } from "@lucidcms/types";
import type { CollectionPermissionAction } from "./types.js";

const externalScopeValues = {
	AccountRead: "account:read",
	UsersList: "users:list",
	MediaRead: "media:read",
	MediaCreate: "media:create",
	MediaUpdate: "media:update",
	MediaDelete: "media:delete",
	MediaResolveUrl: "media:resolve-url",
	LocalesRead: "locales:read",
	RedirectsRead: "redirects:read",
	RequestsRead: "requests:read",
	McpAccess: "mcp:access",
} as const;

export type CollectionExternalScope<
	TAction extends CollectionPermissionAction = CollectionPermissionAction,
> = `documents:${string}:${TAction}`;

/** Converts a kebab-case action into PascalCase, eg. create-request to CreateRequest. */
type PascalAction<TAction extends string> =
	TAction extends `${infer THead}-${infer TTail}`
		? `${Capitalize<THead>}${PascalAction<TTail>}`
		: Capitalize<TAction>;

type DocumentScopeFactories = {
	[
		TAction in CollectionPermissionAction as `Document${PascalAction<TAction>}`
	]: (collectionKey: string) => CollectionExternalScope<TAction>;
};

/** Builds a collection scope key, eg. `documents:pages:read`. */
export const getCollectionExternalScope = <
	const TAction extends CollectionPermissionAction,
>(
	collectionKey: string,
	action: TAction,
): CollectionExternalScope<TAction> => `documents:${collectionKey}:${action}`;

const documentScopeFactories = {
	DocumentRead: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "read"),
	DocumentCreate: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "create"),
	DocumentCreateRequest: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "create-request"),
	DocumentUpdate: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "update"),
	DocumentUpdateRequest: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "update-request"),
	DocumentDelete: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "delete"),
	DocumentDeleteRequest: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "delete-request"),
	DocumentRestoreRevisions: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "restore-revisions"),
	DocumentPublish: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "publish"),
	DocumentPublishRequest: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "publish-request"),
	DocumentReview: (collectionKey: string) =>
		getCollectionExternalScope(collectionKey, "review"),
} satisfies DocumentScopeFactories;

/**
 * Scopes for controlling access to Lucid content.
 *
 * Use the document helpers with a collection key.
 *
 * @example
 * const access = {
 *   type: "scoped",
 *   scopes: [
 *     ExternalScopes.MediaRead,
 *     ExternalScopes.DocumentRead("pages"),
 *   ],
 * } satisfies LucidContentRouteAccess;
 */
export const ExternalScopes = {
	...externalScopeValues,
	...documentScopeFactories,
} as const;

export type CoreExternalScope =
	| (typeof externalScopeValues)[keyof typeof externalScopeValues]
	| CollectionExternalScope;

export type ExternalPrincipalType = "system" | "user";

export type { CustomExternalScopes };

export type ExternalScope =
	| CoreExternalScope
	| Extract<keyof CustomExternalScopes, string>;
