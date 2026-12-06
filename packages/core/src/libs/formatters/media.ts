import type {
	LocalizedMedia,
	Media,
	MediaAdapterData,
	MediaCropState,
	MediaHdr,
	MediaImageFile,
	MediaImageMeta,
	MediaImagePreview,
	MediaListItem,
	MediaOrigin,
	MediaOriginalFile,
	MediaPoster,
	MediaStatus,
	MediaTranslationMap,
	MediaType,
	MediaVideoFile,
	MediaVideoSource,
	PublicMedia,
	PublicMediaListItem,
} from "../../types/response.js";
import isPlainObject from "../../utils/helpers/is-plain-object.js";
import {
	createMediaUrl,
	getMediaOwnership,
	mediaAdapterDataSchema,
	resolveDeliveryUrl,
} from "../../utils/media/index.js";
import type { ServiceContext } from "../../utils/services/types.js";
import type { BooleanInt } from "../db/types.js";
import type {
	MediaDeliveryFile,
	MediaDeliveryLocation,
} from "../media-delivery/types.js";
import formatter, { type ContentReadLocale } from "./helpers.js";

type MediaTranslationProps = {
	title?: string | null;
	alt: string | null;
	description?: string | null;
	summary?: string | null;
	transcript?: string | null;
	locale_code: string | null;
};

export type MediaFormatterOptions = {
	defaultLocale: string | null;
	locales: { code: string }[];
	host: string;
	/** Service context whose `mediaDelivery` resolves each file's URLs. */
	context: ServiceContext;
	/** Uses authenticated CMS URLs for binned files. */
	binned?: boolean;
};

export interface MediaPosterPropsT {
	id: number;
	uid: string;
	key: string;
	status: MediaStatus;
	storage_adapter_key: string;
	storage_adapter_data: MediaAdapterData | null;
	public: BooleanInt;
	origin: MediaOrigin;
	type: MediaType;
	mime_type: string;
	file_extension: string;
	file_name: string | null;
	file_size: number;
	width: number | null;
	height: number | null;
	duration?: number | null;
	focal_x?: number | null;
	focal_y?: number | null;
	crop_x?: number | null;
	crop_y?: number | null;
	crop_width?: number | null;
	crop_height?: number | null;
	crop_rotation?: number | null;
	crop_skew_x?: number | null;
	crop_skew_y?: number | null;
	blur_hash: string | null;
	average_color: string | null;
	base64?: string | null;
	is_dark: BooleanInt | null;
	is_light: BooleanInt | null;
	hdr: MediaHdr | null;
	translations?: MediaTranslationProps[];
	crop?: MediaPosterPropsT[];
}

export interface MediaPropsT extends MediaPosterPropsT {
	parent_media_id?: number | null;
	relation_type?: "crop" | "poster" | null;
	e_tag: string | null;
	created_at: Date | string | null;
	updated_at: Date | string | null;
	poster?: MediaPosterPropsT[];
	folder_id: number | null;
	owner_user_id: number | null;
	is_system: BooleanInt;
	is_deleted: BooleanInt;
	deleted_at: Date | string | null;
	deleted_by: number | null;
}

export const formatFocalPoint = (
	x: number | null | undefined,
	y: number | null | undefined,
): MediaImageMeta["focalPoint"] => {
	if (x === null || y === null || x === undefined || y === undefined) {
		return null;
	}

	return {
		x: x / 10000,
		y: y / 10000,
	};
};

/** Gives delivery adapters a stored file's details. Binned files count as private. */
export const toDeliveryFile = (
	media: Pick<
		MediaPosterPropsT,
		| "uid"
		| "key"
		| "file_name"
		| "type"
		| "mime_type"
		| "file_extension"
		| "width"
		| "height"
		| "duration"
		| "focal_x"
		| "focal_y"
		| "hdr"
		| "public"
		| "storage_adapter_key"
		| "storage_adapter_data"
	>,
	options: Pick<MediaFormatterOptions, "binned">,
): MediaDeliveryFile => ({
	uid: media.uid,
	key: media.key,
	fileName: media.file_name,
	type: media.type,
	mimeType: media.mime_type,
	extension: media.file_extension,
	width: media.width,
	height: media.height,
	duration: media.duration ?? null,
	focalPoint: formatFocalPoint(media.focal_x, media.focal_y),
	hdr: media.hdr,
	public: formatter.formatBoolean(media.public) && !options.binned,
	storage: {
		adapterKey: media.storage_adapter_key,
		adapterData: media.storage_adapter_data,
	},
});

/**
 * Named sources use Lucid's CDN route so it can check access before redirecting.
 * Direct provider URLs are available only for public files.
 */
const locate = (
	file: MediaDeliveryFile,
	location: MediaDeliveryLocation,
	options: Pick<MediaFormatterOptions, "host" | "context">,
): string | null => {
	if ("source" in location) {
		return createMediaUrl({
			uid: file.uid,
			url: file.public
				? (options.context.mediaDelivery.publicUrl ?? options.host)
				: options.host,
			fileName: file.fileName,
			extension: file.extension,
			query: { source: location.source },
		});
	}
	return file.public ? location.url : null;
};

const formatFile = (
	media: MediaPosterPropsT,
	options: MediaFormatterOptions,
) => {
	const { context } = options;
	const delivery = context.mediaDelivery;
	const file = toDeliveryFile(media, options);
	const isPublic = file.public;
	const url = resolveDeliveryUrl({
		context,
		file,
		url: options.host,
	});
	const deliveryData =
		isPublic && delivery.resolveResponseData
			? mediaAdapterDataSchema
					.nullable()
					.parse(
						delivery.resolveResponseData(context, { url: options.host, file }),
					)
			: null;

	return {
		key: media.key,
		fileName: media.file_name,
		url,
		meta: {
			mimeType: media.mime_type,
			extension: media.file_extension,
			fileSize: media.file_size,
		},
		delivery: {
			data: deliveryData,
			supportsPresetQuery:
				media.type === "image" &&
				media.status === "ready" &&
				Boolean(delivery.processImage) &&
				(!isPublic ||
					delivery.resolveFile(context, {
						url: options.host,
						file,
					}).type !== "external"),
		},
	};
};
const formatCropState = (media: MediaPosterPropsT): MediaCropState => {
	const {
		crop_x: x,
		crop_y: y,
		crop_width: width,
		crop_height: height,
		crop_rotation: rotation,
		crop_skew_x: skewX,
		crop_skew_y: skewY,
	} = media;

	if (
		typeof x !== "number" ||
		typeof y !== "number" ||
		typeof width !== "number" ||
		typeof height !== "number" ||
		typeof rotation !== "number" ||
		typeof skewX !== "number" ||
		typeof skewY !== "number"
	) {
		throw new TypeError("Active crop media has incomplete crop state");
	}

	return { x, y, width, height, rotation, skewX, skewY };
};

const formatImageFile = (
	media: MediaPosterPropsT,
	options: MediaFormatterOptions,
): MediaImageFile => {
	const formatSource = (source: MediaPosterPropsT) => {
		const file = formatFile(source, options);

		return {
			...file,
			meta: {
				...file.meta,
				width: source.width,
				height: source.height,
				focalPoint: formatFocalPoint(source.focal_x, source.focal_y),
				blurHash: source.blur_hash,
				averageColor: source.average_color,
				base64: source.type === "image" ? (source.base64 ?? null) : null,
				isDark: formatter.formatBoolean(source.is_dark),
				isLight: formatter.formatBoolean(source.is_light),
				hdr: source.hdr,
			},
		};
	};

	const original = {
		sourceType: "original",
		...formatSource(media),
	} satisfies MediaOriginalFile;
	const activeCrop = media.crop?.[0];
	if (!activeCrop) return original;

	return {
		sourceType: "crop",
		...formatSource(activeCrop),
		crop: formatCropState(activeCrop),
		original,
	};
};

const translationsFor = (
	media: MediaPosterPropsT,
	field: "title" | "alt" | "description" | "summary" | "transcript",
	options: Pick<MediaFormatterOptions, "defaultLocale" | "locales">,
): MediaTranslationMap => {
	const { defaultLocale, locales } = options;
	const unassigned = media.translations?.find(
		(translation) => translation.locale_code === null,
	);
	if (defaultLocale === null) return unassigned?.[field] ?? null;

	const translations = (media.translations ?? []).reduce<
		Record<string, string | null>
	>((result, translation) => {
		if (
			locales.some((locale) => locale.code === translation.locale_code) &&
			translation.locale_code !== null
		) {
			result[translation.locale_code] = translation[field] ?? null;
		}
		return result;
	}, {});

	if (unassigned && !Object.hasOwn(translations, defaultLocale)) {
		translations[defaultLocale] = unassigned[field] ?? null;
	}
	return translations;
};

const formatMediaImagePreview = (props: {
	poster?: MediaPosterPropsT | null;
	options: MediaFormatterOptions;
}): MediaImagePreview | null => {
	if (!props.poster) return null;
	const image = formatImageFile(props.poster, props.options);
	const title = translationsFor(props.poster, "title", props.options);
	const alt = translationsFor(props.poster, "alt", props.options);

	if (image.sourceType === "original") {
		return {
			id: props.poster.id,
			type: "image",
			status: props.poster.status,
			sourceType: image.sourceType,
			origin: props.poster.origin,
			title,
			alt,
			key: image.key,
			fileName: image.fileName,
			url: image.url,
			meta: image.meta,
			delivery: image.delivery,
		};
	}

	return {
		id: props.poster.id,
		type: "image",
		status: props.poster.status,
		sourceType: image.sourceType,
		origin: props.poster.origin,
		title,
		alt,
		key: image.key,
		fileName: image.fileName,
		url: image.url,
		meta: image.meta,
		delivery: image.delivery,
		crop: image.crop,
		original: image.original,
	};
};

const formatPoster = (props: {
	poster?: MediaPosterPropsT | null;
	options: MediaFormatterOptions;
}): MediaPoster | null => {
	if (!props.poster) return null;
	const image = formatImageFile(props.poster, props.options);
	const alt = translationsFor(props.poster, "alt", props.options);

	if (image.sourceType === "original") {
		return {
			id: props.poster.id,
			type: "image",
			status: props.poster.status,
			sourceType: image.sourceType,
			origin: props.poster.origin,
			alt,
			key: image.key,
			fileName: image.fileName,
			url: image.url,
			meta: image.meta,
			delivery: image.delivery,
		};
	}

	return {
		id: props.poster.id,
		type: "image",
		status: props.poster.status,
		sourceType: image.sourceType,
		origin: props.poster.origin,
		alt,
		key: image.key,
		fileName: image.fileName,
		url: image.url,
		meta: image.meta,
		delivery: image.delivery,
		crop: image.crop,
		original: image.original,
	};
};

const formatVideoFile = (
	media: MediaPosterPropsT,
	options: MediaFormatterOptions,
): MediaVideoFile => {
	const file = formatFile(media, options);
	let sources: MediaVideoSource[] = [];

	if (media.status === "ready") {
		const deliveryFile = toDeliveryFile(media, options);
		const resolvedVideo = options.context.mediaDelivery.resolveVideo?.(
			options.context,
			{ url: options.host, file: deliveryFile },
		);
		if (resolvedVideo) {
			sources = resolvedVideo.sources.flatMap((source) => {
				const url = locate(deliveryFile, source, options);
				return url
					? [{ url, mimeType: source.mimeType, kind: source.kind }]
					: [];
			});
		}
	}

	if (media.status === "ready" && sources.length === 0) {
		sources = [
			{
				url: file.url,
				mimeType: file.meta.mimeType,
				kind: "progressive",
			},
		];
	}

	return {
		...file,
		meta: {
			...file.meta,
			width: media.width,
			height: media.height,
			duration: media.duration ?? null,
		},
		sources,
	};
};

const formatMedia = (props: {
	media: MediaPropsT;
	options: MediaFormatterOptions;
}): Media => {
	//* binned media, and its crop and poster, are only seen by people who can browse the library
	const options = formatter.formatBoolean(props.media.is_deleted)
		? { ...props.options, binned: true }
		: props.options;
	const details = {
		folderId: props.media.folder_id,
		origin: props.media.origin,
		public: formatter.formatBoolean(props.media.public),
		ownership: getMediaOwnership(props.media),
		title: translationsFor(props.media, "title", options),
	};
	const lifecycle = {
		isDeleted: formatter.formatBoolean(props.media.is_deleted),
		deletedAt: formatter.formatDate(props.media.deleted_at),
		deletedBy: props.media.deleted_by,
		createdAt: formatter.formatDate(props.media.created_at),
		updatedAt: formatter.formatDate(props.media.updated_at),
	};

	switch (props.media.type) {
		case "image": {
			const image = formatImageFile(props.media, options);
			const alt = translationsFor(props.media, "alt", options);

			if (image.sourceType === "original") {
				return {
					id: props.media.id,
					type: "image",
					status: props.media.status,
					sourceType: image.sourceType,
					...details,
					alt,
					key: image.key,
					fileName: image.fileName,
					url: image.url,
					meta: image.meta,
					delivery: image.delivery,
					...lifecycle,
				};
			}

			return {
				id: props.media.id,
				type: "image",
				status: props.media.status,
				sourceType: image.sourceType,
				...details,
				alt,
				key: image.key,
				fileName: image.fileName,
				url: image.url,
				meta: image.meta,
				delivery: image.delivery,
				crop: image.crop,
				original: image.original,
				...lifecycle,
			};
		}
		case "video": {
			const file = formatVideoFile(props.media, options);
			return {
				id: props.media.id,
				type: "video",
				status: props.media.status,
				...details,
				description: translationsFor(props.media, "description", options),
				...file,
				poster: formatPoster({
					poster: props.media.poster?.[0],
					options,
				}),
				...lifecycle,
			};
		}
		case "audio": {
			const file = formatFile(props.media, options);
			return {
				id: props.media.id,
				type: "audio",
				status: props.media.status,
				...details,
				description: translationsFor(props.media, "description", options),
				transcript: translationsFor(props.media, "transcript", options),
				key: file.key,
				fileName: file.fileName,
				url: file.url,
				meta: {
					...file.meta,
					duration: props.media.duration ?? null,
				},
				delivery: file.delivery,
				...lifecycle,
			};
		}
		case "document":
			return {
				id: props.media.id,
				type: "document",
				status: props.media.status,
				...details,
				summary: translationsFor(props.media, "summary", options),
				...formatFile(props.media, options),
				...lifecycle,
			};
		case "archive":
			return {
				id: props.media.id,
				type: "archive",
				status: props.media.status,
				...details,
				...formatFile(props.media, options),
				...lifecycle,
			};
		case "unknown":
			return {
				id: props.media.id,
				type: "unknown",
				status: props.media.status,
				...details,
				...formatFile(props.media, options),
				...lifecycle,
			};
		default:
			props.media.type satisfies never;
			throw new TypeError(`Unsupported media type: ${props.media.type}`);
	}
};

/** Leaves out the details only the admin uses, as content API reads do. */
function toPublicMedia(media: Media): PublicMedia;
function toPublicMedia(media: MediaListItem): PublicMediaListItem;
function toPublicMedia(
	media: MediaListItem,
): PublicMedia | PublicMediaListItem {
	const {
		folderId: _folderId,
		ownership: _ownership,
		isDeleted: _isDeleted,
		deletedAt: _deletedAt,
		deletedBy: _deletedBy,
		...publicMedia
	} = media;
	return publicMedia;
}

type FormatOptions = {
	options: MediaFormatterOptions;
	/** Leaves out the details only the admin uses, for content API reads. */
	public?: boolean;
};

/** Formats media, with its text in one locale when given a read locale, or every translation without one. */
function formatSingle(
	props: FormatOptions & {
		media: MediaPropsT;
		read?: null;
		public?: false;
	},
): Media;
function formatSingle(
	props: FormatOptions & {
		media: MediaPropsT;
		read?: ContentReadLocale | null;
	},
): PublicMedia | LocalizedMedia<PublicMedia>;
function formatSingle(
	props: FormatOptions & {
		media: MediaPropsT;
		read?: ContentReadLocale | null;
	},
): PublicMedia | LocalizedMedia<PublicMedia> {
	const formatted = formatMedia(props);
	const media = props.public ? toPublicMedia(formatted) : formatted;
	return props.read ? localizeMedia(media, props.read) : media;
}

/** Formats media for lists, leaving audio transcripts out unless the list includes them, with text in one locale when given a read locale. */
function formatMultiple(
	props: FormatOptions & {
		media: MediaPropsT[];
		include: { transcripts: boolean };
		read?: null;
		public?: false;
	},
): MediaListItem[];
function formatMultiple(
	props: FormatOptions & {
		media: MediaPropsT[];
		include: { transcripts: boolean };
		read?: ContentReadLocale | null;
	},
): Array<PublicMediaListItem | LocalizedMedia<PublicMediaListItem>>;
function formatMultiple(
	props: FormatOptions & {
		media: MediaPropsT[];
		include: { transcripts: boolean };
		read?: ContentReadLocale | null;
	},
): Array<PublicMediaListItem | LocalizedMedia<PublicMediaListItem>> {
	const { read } = props;
	return props.media.map((media) => {
		let item: MediaListItem = formatMedia({ media, options: props.options });
		if (item.type === "audio" && !props.include.transcripts) {
			const { transcript: _transcript, ...listed } = item;
			item = listed;
		}
		const shaped = props.public ? toPublicMedia(item) : item;
		return read ? localizeMedia(shaped, read) : shaped;
	});
}

const localizedTextKeys = new Set([
	"title",
	"alt",
	"description",
	"summary",
	"transcript",
]);

const localizeText = (media: object, read: ContentReadLocale): object =>
	Object.fromEntries(
		Object.entries(media).map(([key, value]) => {
			if (localizedTextKeys.has(key) && isPlainObject(value)) {
				return [key, formatter.pickTranslation(value, read)];
			}
			if (key === "poster" && isPlainObject(value)) {
				return [key, localizeText(value, read)];
			}
			return [key, value];
		}),
	);

/** Gives media, or an image preview such as a profile picture, its text in the read's locale, including a video poster's. */
const localizeMedia = <
	TMedia extends PublicMedia | PublicMediaListItem | MediaImagePreview,
>(
	media: TMedia,
	read: ContentReadLocale,
): LocalizedMedia<TMedia> =>
	// The runtime shape follows `LocalizedMedia`, which describes what `localizeText` maps.
	localizeText(media, read) as LocalizedMedia<TMedia>;

export default {
	formatMultiple,
	formatSingle,
	toPublicMedia,
	formatMediaImagePreview,
	formatPoster,
	formatFocalPoint,
	localizeMedia,
};
