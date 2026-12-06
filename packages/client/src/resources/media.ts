import type {
	ContentList,
	ContentLocaleInput,
	ContentMedia,
	IsLocalized,
	MediaResolveUrlOptions,
	MediaUrl,
	PublicMedia,
	PublicMediaListItem,
} from "@lucidcms/types";
import type { MediaListOptions } from "../types/contracts.js";
import type { LucidClientResponse } from "../types/errors.js";
import type {
	LucidRequestOptions,
	LucidTransport,
} from "../types/transport.js";
import { encodePathSegment } from "../utils/url.js";

export type MediaGetSingleInput<
	TLocale extends string | undefined = undefined,
> = {
	id: number;
	/** The locale empty text falls back to, such as the default locale. */
	fallbackLocale?: string;
	request?: LucidRequestOptions;
} & ContentLocaleInput<TLocale>;

export type MediaGetMultipleInput<
	TLocale extends string | undefined = undefined,
> = MediaListOptions & {
	/** The locale empty text falls back to, such as the default locale. */
	fallbackLocale?: string;
	request?: LucidRequestOptions;
} & ContentLocaleInput<TLocale>;

export type MediaGetSingleResponse<
	TLocale extends string | undefined = undefined,
> = LucidClientResponse<ContentMedia<PublicMedia, IsLocalized<TLocale>>>;

/** List items leave out audio transcripts unless `include` has `transcripts`. */
export type MediaGetMultipleResponse<
	TLocale extends string | undefined = undefined,
> = LucidClientResponse<
	ContentList<ContentMedia<PublicMediaListItem, IsLocalized<TLocale>>>
>;

export type MediaResolveUrlInput = MediaResolveUrlOptions & {
	/** The media ID. */
	id: number;
	request?: LucidRequestOptions;
};

export type MediaResolveUrlResponse = LucidClientResponse<MediaUrl>;

export interface LucidMediaClient {
	/** Fetches one media item by id. */
	getSingle<TLocale extends string | undefined = undefined>(
		input: MediaGetSingleInput<TLocale>,
	): Promise<MediaGetSingleResponse<TLocale>>;

	/** Fetches a paginated list of media items. */
	getMultiple<TLocale extends string | undefined = undefined>(
		input?: MediaGetMultipleInput<TLocale>,
	): Promise<MediaGetMultipleResponse<TLocale>>;

	/** Gets the URL a media item is shown at, with an optional image preset or format. */
	resolveUrl(input: MediaResolveUrlInput): Promise<MediaResolveUrlResponse>;
}

/** Creates the media resource used by the public Lucid client. */
export const createMediaClient = (
	transport: LucidTransport,
): LucidMediaClient => ({
	getSingle: async <TLocale extends string | undefined = undefined>(
		input: MediaGetSingleInput<TLocale>,
	) =>
		await transport.request<ContentMedia<PublicMedia, IsLocalized<TLocale>>>({
			operation: "media.getSingle",
			method: "GET",
			path: `/media/${encodePathSegment(String(input.id))}`,
			query: { locale: input.locale, fallbackLocale: input.fallbackLocale },
			request: input.request,
		}),
	getMultiple: async <TLocale extends string | undefined = undefined>(
		input: MediaGetMultipleInput<TLocale> = {},
	) =>
		await transport.request<
			ContentList<ContentMedia<PublicMediaListItem, IsLocalized<TLocale>>>
		>({
			operation: "media.getMultiple",
			method: "GET",
			path: "/media",
			query: {
				filter: input.filter,
				sort: input.sort,
				include: input.include,
				page: input.page,
				perPage: input.perPage,
				locale: input.locale,
				fallbackLocale: input.fallbackLocale,
			},
			request: input.request,
			list: true,
		}),
	resolveUrl: async (input) =>
		await transport.request<MediaUrl>({
			operation: "media.resolveUrl",
			method: "GET",
			path: `/media/${encodePathSegment(String(input.id))}/url`,
			query: {
				preset: input.preset,
				format: input.format,
			},
			request: input.request,
		}),
});
