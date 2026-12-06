import { defineToolkit } from "@lucidcms/core/toolkit";
import type { CollectionDocumentKey, CoreToolkit } from "@lucidcms/core/types";
import resolve, { type PagesResolveInput } from "./resolve/index.js";

const createPagesToolkit = (core: CoreToolkit) => ({
	/** Finds a document in a pages collection by its path, as the content API returns it. */
	resolve: <
		TCollectionKey extends CollectionDocumentKey,
		TLocale extends string | undefined = undefined,
	>(
		input: PagesResolveInput<TCollectionKey, TLocale>,
	) => resolve(core, input),
});

/** Page lookup helpers available on toolkit.pages when the pages plugin is configured. */
export type PagesToolkit = ReturnType<typeof createPagesToolkit>;

declare module "@lucidcms/core/types" {
	interface ToolkitServices {
		pages: PagesToolkit;
	}
}

export default defineToolkit({
	key: "pages",
	create: ({ core }) => createPagesToolkit(core),
});
