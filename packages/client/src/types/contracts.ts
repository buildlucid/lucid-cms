import type { FilterCondition, SortDirection } from "@lucidcms/types";

/** Media filters. A plain value matches for equality and a list of values matches any of them. */
export type MediaFilters = Partial<
	Record<
		| "id"
		| "title"
		| "key"
		| "status"
		| "mimeType"
		| "folderId"
		| "type"
		| "extension"
		| "public"
		| "origin"
		| "fileSize"
		| "width"
		| "height"
		| "createdAt"
		| "updatedAt",
		FilterCondition
	>
>;

/** What a read of a page of media takes, apart from its locale. */
export type MediaListOptions = {
	/** One filter object, whose conditions must all match, or a list of them, where any may match. */
	filter?: MediaFilters | MediaFilters[];
	sort?: Array<{
		key:
			| "createdAt"
			| "updatedAt"
			| "title"
			| "fileSize"
			| "width"
			| "height"
			| "mimeType"
			| "extension";
		direction: SortDirection;
	}>;
	/** Audio transcripts, which lists otherwise leave out. */
	include?: "transcripts"[];
	/** One-based page number. */
	page?: number;
	/** Media per page, up to 100. */
	perPage?: number;
};
