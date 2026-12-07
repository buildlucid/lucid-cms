import { flattenFilters } from "@lucidcms/client/contract";
import type z from "zod";
import constants from "../../constants/constants.js";
import type {
	ContentGetMultipleQueryParams,
	ContentGetSingleQueryParams,
} from "../../schemas/documents.js";
import type {
	DocumentFilters,
	QueryParamFilterCondition,
} from "../../types/query-params.js";
import type { ContentPagination } from "../../types/response.js";
import decodeError from "../../utils/errors/decode-error.js";
import getLastPage from "../../utils/helpers/get-last-page.js";
import type { ServiceResponse } from "../../utils/services/types.js";
import parseFormattedQuery from "../http/utils/parse-formatted-query.js";
import { copy, type ServerCopyDescriptor } from "../i18n/index.js";

type PaginatedQuery = {
	page?: number;
	perPage?: number;
};

type DocumentQuery = {
	filter?: DocumentFilters | DocumentFilters[];
};

type ResolvedServiceResponse<T> = Awaited<ServiceResponse<T>>;

type ToolkitServiceErrorCopy = Pick<
	ServerCopyDescriptor,
	"key" | "defaultMessage"
>;

type ToolkitServiceErrorConfig = {
	name?: ToolkitServiceErrorCopy;
	message: ToolkitServiceErrorCopy;
};

type ToolkitServiceOptions<T, TInput> = ToolkitServiceErrorConfig &
	(
		| {
				schema: z.ZodType<TInput>;
				input: unknown;
				handler: (input: TInput) => ServiceResponse<T>;
		  }
		| {
				schema?: never;
				input?: never;
				handler: () => ServiceResponse<T>;
		  }
	);

type ServiceDocumentFilter = NonNullable<
	| ContentGetSingleQueryParams["filter"]
	| ContentGetMultipleQueryParams["filter"]
>;
type ServiceDocumentFilterOr = NonNullable<
	| ContentGetSingleQueryParams["filterOr"]
	| ContentGetMultipleQueryParams["filterOr"]
>;

type NormalizedDocumentFilters = {
	filter?: ServiceDocumentFilter;
	filterOr?: ServiceDocumentFilterOr;
};

/** Maps one filter object to a query's AND filters, and a list of them to its OR groups. */
const normalizeToolkitDocumentFilters = (
	filters?: DocumentFilters | DocumentFilters[],
): NormalizedDocumentFilters => {
	if (!filters) return {};

	if (!Array.isArray(filters)) {
		const conditions: QueryParamFilterCondition[] = flattenFilters(filters);
		return {
			filter: Object.fromEntries(
				conditions.map(({ key, ...filter }) => [key, filter]),
			) as ServiceDocumentFilter,
		};
	}

	const filterOr = filters
		.map((filterGroup) => flattenFilters(filterGroup))
		.filter((filterGroup) => filterGroup.length > 0);

	return filterOr.length > 0
		? { filterOr: filterOr as ServiceDocumentFilterOr }
		: {};
};

/** Flattens nested document filters so toolkit calls match the internal service query shape. */
export const normalizeDocumentQuery = <T extends DocumentQuery>(
	query?: T,
): Omit<T, "filter"> & NormalizedDocumentFilters => {
	const normalizedQuery = query ?? ({} as T);
	const { filter, ...restQuery } = normalizedQuery;

	return {
		...restQuery,
		...normalizeToolkitDocumentFilters(filter),
	};
};

/** Applies pagination defaults and flattens nested document filters for toolkit document queries. */
export const normalizePaginatedDocumentQuery = <
	T extends PaginatedQuery & DocumentQuery,
>(
	query?: T,
): Omit<T, "filter" | "page" | "perPage"> & {
	filter?: ServiceDocumentFilter;
	filterOr?: ServiceDocumentFilterOr;
	page: number;
	perPage: number;
} => {
	const normalizedQuery = query ?? ({} as T);
	const { filter, page, perPage, ...restQuery } = normalizedQuery;

	return {
		...restQuery,
		...normalizeToolkitDocumentFilters(filter),
		page: page ?? constants.query.page,
		perPage: perPage ?? constants.query.perPage,
	};
};

/**
 * Flattens list options into a validated service query, treating a list of filter objects as OR
 * groups.
 */
export const parseListQuery = async <T extends z.ZodType>(
	schema: T,
	options: DocumentQuery & {
		sort?: unknown;
		include?: unknown;
		page: number;
		perPage: number;
	},
): ServiceResponse<z.infer<T>> => {
	const parsed = await parseFormattedQuery(
		schema,
		normalizeDocumentQuery({
			filter: options.filter,
			sort: options.sort,
			include: options.include,
			page: options.page,
			perPage: options.perPage,
		}),
	);
	if (!parsed.success) {
		return {
			error: { type: "validation", status: 400, issues: parsed.error.issues },
			data: undefined,
		};
	}

	return { error: undefined, data: parsed.data };
};

/** Validates optional input, passes parsed values to the handler and converts unexpected errors to service results. */
export const runToolkitService = async <T, TInput = never>(
	options: ToolkitServiceOptions<T, TInput>,
): ServiceResponse<T> => {
	try {
		if (options.schema) {
			const parsed = await options.schema.safeParseAsync(options.input);
			if (!parsed.success) {
				return {
					error: {
						type: "validation",
						status: 400,
						issues: parsed.error.issues,
					},
					data: undefined,
				};
			}

			return await options.handler(parsed.data);
		}

		return await options.handler();
	} catch (error) {
		if (error instanceof Error) {
			const decodedError = decodeError(error);

			return {
				error: {
					type: "basic",
					name: options.name
						? copy(`server:${options.name.key}`, {
								defaultMessage: options.name.defaultMessage,
							})
						: copy("server:core.errors.default.name", {
								defaultMessage: decodedError.name,
							}),
					message: copy(`server:${options.message.key}`, {
						defaultMessage: options.message.defaultMessage,
					}),
					status: decodedError.status,
					code: decodedError.code,
					errors: undefined,
				},
				data: undefined,
			} satisfies ResolvedServiceResponse<T>;
		}

		return {
			error: {
				type: "basic",
				name: options.name
					? copy(`server:${options.name.key}`, {
							defaultMessage: options.name.defaultMessage,
						})
					: copy("server:core.errors.default.name", {
							defaultMessage: constants.errors.name,
						}),
				message: copy(`server:${options.message.key}`, {
					defaultMessage: options.message.defaultMessage,
				}),
				status: constants.errors.status,
			},
			data: undefined,
		} satisfies ResolvedServiceResponse<T>;
	}
};

/** Where a page of `total` matches is, as the content API's response `meta` reports it. */
export const toPagination = (
	total: number,
	query: { page: number; perPage: number },
): ContentPagination => ({
	currentPage: query.page,
	perPage: query.perPage,
	total,
	lastPage: getLastPage(total, query.perPage),
});
