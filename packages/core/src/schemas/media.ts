import * as z from "zod";
import type { MediaHdr, MediaType } from "../types/response.js";
import type { ControllerSchema } from "../types/schema.js";
import mediaAdapterDataSchema from "../utils/media/adapter-data.js";
import { queryFormatted, queryString } from "./helpers/querystring.js";
import {
	contentFallbackLocaleSchema,
	contentLocaleSchema,
} from "./shared/content.js";

export const mediaTranslationsResponseSchema = z
	.union([z.string(), z.record(z.string(), z.string().nullable())])
	.nullable()
	.meta({
		description:
			"Unassigned text, translated values keyed by locale code, or null when absent",
	});

const focalPointSchema = z.object({
	x: z.number().min(0).max(1).meta({
		description: "Horizontal focal point, normalized from 0 to 1",
		example: 0.5,
	}),
	y: z.number().min(0).max(1).meta({
		description: "Vertical focal point, normalized from 0 to 1",
		example: 0.5,
	}),
});

export const mediaOriginSchema = z.enum([
	"human",
	"ai_generated",
	"ai_modified",
]);

export const mediaStatusSchema = z.enum(["processing", "ready", "failed"]);
export const mediaTypeSchema = z.enum([
	"image",
	"video",
	"audio",
	"document",
	"archive",
	"unknown",
]) satisfies z.ZodType<MediaType>;
const mediaHdrSchema = z.enum([
	"gain-map",
	"pq",
	"hlg",
]) satisfies z.ZodType<MediaHdr>;

const mediaFileMetaResponseSchema = z.object({
	mimeType: z
		.string()
		.meta({ description: "MIME type", example: "image/jpeg" }),
	extension: z
		.string()
		.meta({ description: "File extension", example: "jpeg" }),
	fileSize: z
		.number()
		.meta({ description: "File size in bytes", example: 100 }),
});

const mediaImageMetaResponseSchema = mediaFileMetaResponseSchema
	.extend({
		width: z
			.number()
			.nullable()
			.meta({ description: "Image width", example: 100 }),
		height: z
			.number()
			.nullable()
			.meta({ description: "Image height", example: 100 }),
		focalPoint: focalPointSchema.nullable().meta({
			description: "Image focal point for presentation cropping",
		}),
		blurHash: z.string().nullable().meta({
			description: "BlurHash for image previews",
			example: "AQABAAAABAAAAgAA...",
		}),
		averageColor: z.string().nullable().meta({
			description: "Average color of the image",
			example: "rgba(255, 255, 255, 1)",
		}),
		base64: z.string().nullable().meta({
			description: "Tiny base64-encoded image placeholder",
			example:
				"data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoKAAcAAUAmJQBOgCH5AQAA",
		}),
		isDark: z.boolean().nullable().meta({
			description: "Whether the image is predominantly dark",
			example: true,
		}),
		isLight: z.boolean().nullable().meta({
			description: "Whether the image is predominantly light",
			example: true,
		}),
		hdr: mediaHdrSchema.nullable().meta({
			description:
				"How the image holds HDR: a gain map over an SDR image, or PQ or HLG pixels. Null for SDR images",
			example: "gain-map",
		}),
	})
	.meta({
		description: "Image file metadata",
	});

const mediaVideoMetaResponseSchema = mediaFileMetaResponseSchema.extend({
	width: z.number().nullable().meta({
		description: "Intrinsic video width",
		example: 1920,
	}),
	height: z.number().nullable().meta({
		description: "Intrinsic video height",
		example: 1080,
	}),
	duration: z.number().nullable().meta({
		description: "Video duration in seconds",
		example: 12.5,
	}),
});

const mediaAudioMetaResponseSchema = mediaFileMetaResponseSchema.extend({
	duration: z.number().nullable().meta({
		description: "Audio duration in seconds",
		example: 180.5,
	}),
});

const mediaCropStateSchema = z.object({
	x: z.number().min(0).max(1),
	y: z.number().min(0).max(1),
	width: z.number().positive().max(1),
	height: z.number().positive().max(1),
	rotation: z.number().min(-180).max(180),
	skewX: z.number().min(-45).max(45),
	skewY: z.number().min(-45).max(45),
});

const mediaFileIdentityResponseShape = {
	key: z.string().meta({
		description: "Storage key",
		example: "123e4567e89b12d3a456426614174000",
	}),
	url: z.string().meta({ description: "Public file URL" }),
	fileName: z.string().nullable().meta({
		description: "Original file name",
		example: "placeholder-image.png",
	}),
	delivery: z.object({
		data: mediaAdapterDataSchema.nullable().meta({
			description: "JSON-safe data explicitly exposed by the delivery adapter",
		}),
		supportsPresetQuery: z.boolean().meta({
			description: "Whether this URL accepts Lucid image preset queries",
		}),
	}),
};

const mediaImageOriginalResponseShape = {
	...mediaFileIdentityResponseShape,
	sourceType: z.literal("original"),
	meta: mediaImageMetaResponseSchema,
};

const mediaOriginalFileResponseSchema = z.object(
	mediaImageOriginalResponseShape,
);

const mediaFileResponseShape = {
	...mediaFileIdentityResponseShape,
	meta: mediaFileMetaResponseSchema,
};

const mediaAudioFileResponseShape = {
	...mediaFileIdentityResponseShape,
	meta: mediaAudioMetaResponseSchema,
};

const mediaVideoSourceResponseSchema = z.object({
	url: z.string(),
	mimeType: z.string(),
	kind: z.enum(["progressive", "hls", "dash"]),
});

const mediaVideoFileResponseShape = {
	...mediaFileIdentityResponseShape,
	meta: mediaVideoMetaResponseSchema,
	sources: z.array(mediaVideoSourceResponseSchema),
};

const mediaImageCropResponseShape = {
	...mediaFileIdentityResponseShape,
	sourceType: z.literal("crop"),
	crop: mediaCropStateSchema,
	meta: mediaImageMetaResponseSchema,
	original: mediaOriginalFileResponseSchema,
};

export const mediaCropInputSchema = z.object({
	key: z.string().trim(),
	fileName: z.string().trim(),
	width: z.number().positive(),
	height: z.number().positive(),
	focalPoint: focalPointSchema.nullable().optional(),
	blurHash: z.string().trim().nullable().optional(),
	averageColor: z.string().trim().nullable().optional(),
	base64: z.string().trim().nullable().optional(),
	isDark: z.boolean().nullable().optional(),
	isLight: z.boolean().nullable().optional(),
	state: mediaCropStateSchema
		.refine((state) => state.x + state.width <= 1.000001, {
			message: "Crop width must remain within the source image.",
		})
		.refine((state) => state.y + state.height <= 1.000001, {
			message: "Crop height must remain within the source image.",
		}),
});

const uploadPartSchema = z.object({
	partNumber: z.number().int().positive(),
	etag: z.string().trim(),
	size: z.number().nonnegative().optional(),
});

export const uploadSessionResponseSchema = z.discriminatedUnion("protocol", [
	z.object({
		protocol: z.literal("http"),
		key: z.string(),
		sessionId: z.string(),
		expiresAt: z.string(),
		request: z.object({
			url: z.string(),
			method: z.enum(["PUT", "POST"]),
			headers: z.record(z.string(), z.string()).optional(),
			body: z.union([
				z.object({ type: z.literal("raw") }),
				z.object({
					type: z.literal("form-data"),
					fileField: z.string(),
					fields: z.record(z.string(), z.string()),
				}),
			]),
		}),
	}),
	z.object({
		protocol: z.literal("multipart-parts"),
		key: z.string(),
		sessionId: z.string(),
		partSize: z.number(),
		expiresAt: z.string(),
		uploadedParts: z.array(uploadPartSchema),
	}),
	z.object({
		protocol: z.literal("tus"),
		key: z.string(),
		sessionId: z.string(),
		endpoint: z.string(),
		headers: z.record(z.string(), z.string()),
		metadata: z.record(z.string(), z.string()).optional(),
		expiresAt: z.string(),
	}),
]);

const getUploadSessionResponseSchema = z.discriminatedUnion("canResume", [
	z.object({
		canResume: z.literal(true),
		protocol: z.literal("multipart-parts"),
		key: z.string(),
		sessionId: z.string(),
		partSize: z.number(),
		expiresAt: z.string(),
		uploadedParts: z.array(uploadPartSchema),
	}),
	z.object({
		canResume: z.literal(true),
		protocol: z.literal("tus"),
		key: z.string(),
		sessionId: z.string(),
		endpoint: z.string(),
		headers: z.record(z.string(), z.string()),
		metadata: z.record(z.string(), z.string()).optional(),
		expiresAt: z.string(),
	}),
	z.object({
		canResume: z.literal(false),
		sessionId: z.string(),
		reason: z.enum([
			"protocol_not_resumable",
			"adapter_not_resumable",
			"adapter_changed",
		]),
	}),
]);

const uploadSessionParamsSchema = z.object({
	sessionId: z.string().trim().meta({
		description: "The upload session ID",
		example: "1e2230b6-8b62-4f31-a2d4-f4723d58d74a",
	}),
});

const mediaImagePreviewResponseShape = {
	id: z.number().meta({ description: "Media ID", example: 2 }),
	type: z.literal("image"),
	status: mediaStatusSchema,
	origin: mediaOriginSchema.meta({
		description: "The provenance origin of the media item",
		example: "human",
	}),
	title: mediaTranslationsResponseSchema,
	alt: mediaTranslationsResponseSchema,
};

export const mediaImagePreviewResponseSchema = z.discriminatedUnion(
	"sourceType",
	[
		z.object({
			...mediaImagePreviewResponseShape,
			...mediaImageOriginalResponseShape,
		}),
		z.object({
			...mediaImagePreviewResponseShape,
			...mediaImageCropResponseShape,
		}),
	],
);

const mediaPosterResponseShape = {
	id: z.number().meta({ description: "Media ID", example: 2 }),
	type: z.literal("image"),
	status: mediaStatusSchema,
	origin: mediaOriginSchema.meta({
		description: "The provenance origin of the media item",
		example: "human",
	}),
	alt: mediaTranslationsResponseSchema,
};

const mediaPosterResponseSchema = z.discriminatedUnion("sourceType", [
	z.object({
		...mediaPosterResponseShape,
		...mediaImageOriginalResponseShape,
	}),
	z.object({
		...mediaPosterResponseShape,
		...mediaImageCropResponseShape,
	}),
]);

const mediaIdResponseSchema = z
	.number()
	.meta({ description: "Media ID", example: 1 });

const mediaBaseResponseShape = {
	status: mediaStatusSchema,
	origin: mediaOriginSchema.meta({
		description: "The provenance origin of the media item",
		example: "human",
	}),
	title: mediaTranslationsResponseSchema,
};

const mediaOwnershipResponseSchema = z
	.discriminatedUnion("type", [
		z.object({ type: z.literal("library") }),
		z.object({
			type: z.literal("user"),
			userId: z.number().meta({ description: "The owner's user ID" }),
		}),
		z.object({ type: z.literal("system") }),
	])
	.meta({
		description:
			"Who the media belongs to. Library media is shared, user media is personal to its owner and system media is managed by another record",
		example: { type: "library" },
	});

const mediaStateResponseShape = {
	public: z.boolean().meta({
		description:
			"Media visibility. Private media can only be accessed by authorized users and when shared",
		example: true,
	}),
	createdAt: z.string().nullable().meta({
		description: "Creation timestamp",
		example: "2022-01-01T00:00:00Z",
	}),
	updatedAt: z.string().nullable().meta({
		description: "Last update timestamp",
		example: "2022-01-01T00:00:00Z",
	}),
};

/** Details only the admin uses, which content API responses leave out. */
const mediaAdminResponseShape = {
	folderId: z.number().nullable().meta({
		description: "Media folder ID",
		example: 1,
	}),
	ownership: mediaOwnershipResponseSchema,
	isDeleted: z.boolean().nullable().meta({
		description: "Whether the media is deleted",
		example: true,
	}),
	deletedAt: z.string().nullable().meta({
		description: "The date the media was deleted",
		example: "2022-01-01T00:00:00Z",
	}),
	deletedBy: z.number().nullable().meta({
		description: "The user who deleted the media",
		example: 1,
	}),
};

/** Builds the single and list media response schemas, with the admin's details for admin routes or none for content routes. */
const createMediaResponseSchemas = <TAdminShape extends z.ZodRawShape>(
	adminShape: TAdminShape,
) => {
	const stateShape = { ...mediaStateResponseShape, ...adminShape };
	const imageShape = {
		id: mediaIdResponseSchema,
		type: z.literal("image"),
		...mediaBaseResponseShape,
		alt: mediaTranslationsResponseSchema,
		...stateShape,
	};
	const audioShape = {
		id: mediaIdResponseSchema,
		type: z.literal("audio"),
		...mediaBaseResponseShape,
		description: mediaTranslationsResponseSchema,
		...mediaAudioFileResponseShape,
		...stateShape,
	};
	const typeSchemas = [
		z.discriminatedUnion("sourceType", [
			z.object({
				...imageShape,
				...mediaImageOriginalResponseShape,
			}),
			z.object({
				...imageShape,
				...mediaImageCropResponseShape,
			}),
		]),
		z.object({
			id: mediaIdResponseSchema,
			type: z.literal("video"),
			...mediaBaseResponseShape,
			description: mediaTranslationsResponseSchema,
			...mediaVideoFileResponseShape,
			poster: mediaPosterResponseSchema.nullable().meta({
				description: "Poster image data",
			}),
			...stateShape,
		}),
		z.object({
			id: mediaIdResponseSchema,
			type: z.literal("document"),
			...mediaBaseResponseShape,
			summary: mediaTranslationsResponseSchema,
			...mediaFileResponseShape,
			...stateShape,
		}),
		z.object({
			id: mediaIdResponseSchema,
			type: z.literal("archive"),
			...mediaBaseResponseShape,
			...mediaFileResponseShape,
			...stateShape,
		}),
		z.object({
			id: mediaIdResponseSchema,
			type: z.literal("unknown"),
			...mediaBaseResponseShape,
			...mediaFileResponseShape,
			...stateShape,
		}),
	] as const;

	return {
		single: z.union([
			...typeSchemas,
			z.object({
				...audioShape,
				transcript: mediaTranslationsResponseSchema.meta({
					description: "The words spoken, as a text alternative to the audio",
				}),
			}),
		]),
		/** List responses include audio transcripts only when requested with `transcripts`, while single-media responses always include them. */
		listItem: z.union([
			...typeSchemas,
			z.object({
				...audioShape,
				transcript: mediaTranslationsResponseSchema.optional().meta({
					description:
						"The words spoken, as a text alternative to the audio, when the list includes transcripts",
				}),
			}),
		]),
	};
};

const adminMediaResponseSchemas = createMediaResponseSchemas(
	mediaAdminResponseShape,
);
const publicMediaResponseSchemas = createMediaResponseSchemas({});

export const mediaResponseSchema = adminMediaResponseSchemas.single;
export const mediaListItemResponseSchema = adminMediaResponseSchemas.listItem;

const mediaGetMultipleQueryStringSchema = z
	.object({
		"filter[id]": queryString.schema.filter(true, { example: "1" }),
		"filter[title]": queryString.schema.filter(false, {
			example: "Thumbnail",
		}),
		"filter[key]": queryString.schema.filter(false, {
			example: "thumbnail-2022",
		}),
		"filter[status]": queryString.schema.filter(true, {
			example: "ready",
		}),
		"filter[mimeType]": queryString.schema.filter(true, {
			example: "image/png",
		}),
		"filter[folderId]": queryString.schema.filter(false, {
			example: "1",
			nullable: true,
		}),
		"filter[type]": queryString.schema.filter(true, {
			example: "document",
		}),
		"filter[extension]": queryString.schema.filter(true, {
			example: "jpg",
		}),
		"filter[public]": queryString.schema.filter(false, {
			example: "true",
		}),
		"filter[origin]": queryString.schema.filter(true, {
			example: "human",
		}),
		"filter[fileSize]": queryString.schema.filter(false, {
			example: "1048576",
		}),
		"filter[width]": queryString.schema.filter(false, {
			example: "1920",
		}),
		"filter[height]": queryString.schema.filter(false, {
			example: "1080",
		}),
		"filter[createdAt]": queryString.schema.filter(false, {
			example: "2026-01-01T00:00:00Z",
		}),
		"filter[updatedAt]": queryString.schema.filter(false, {
			example: "2026-01-01T00:00:00Z",
		}),
		sort: queryString.schema.sort(
			"createdAt,updatedAt,title,fileSize,width,height,mimeType,extension",
		),
		include: queryString.schema.include("transcripts"),
		page: queryString.schema.page,
		perPage: queryString.schema.perPage,
	})
	.meta(queryString.meta);

//* the admin library can also list personal and system media
const mediaAdminGetMultipleQueryStringSchema = mediaGetMultipleQueryStringSchema
	.extend({
		"filter[isDeleted]": queryString.schema.filter(false, {
			example: "true",
		}),
		"filter[deletedBy]": queryString.schema.filter(true, {
			example: "1",
		}),
		"filter[ownership]": queryString.schema.filter(true, {
			example: "library",
		}),
		"filter[ownerId]": queryString.schema.filter(true, {
			example: "1",
		}),
		sort: queryString.schema.sort(
			"createdAt,updatedAt,title,fileSize,width,height,mimeType,extension,deletedBy,deletedAt",
		),
	})
	.meta(queryString.meta);

const mediaFilterShape = {
	id: queryFormatted.schema.filters.union.optional(),
	title: queryFormatted.schema.filters.single.optional(),
	key: queryFormatted.schema.filters.single.optional(),
	status: queryFormatted.schema.filters.union.optional(),
	mimeType: queryFormatted.schema.filters.union.optional(),
	folderId: queryFormatted.schema.filters.single.optional(),
	type: queryFormatted.schema.filters.union.optional(),
	extension: queryFormatted.schema.filters.union.optional(),
	public: queryFormatted.schema.filters.single.optional(),
	origin: queryFormatted.schema.filters.union.optional(),
	fileSize: queryFormatted.schema.filters.single.optional(),
	width: queryFormatted.schema.filters.single.optional(),
	height: queryFormatted.schema.filters.single.optional(),
	createdAt: queryFormatted.schema.filters.single.optional(),
	updatedAt: queryFormatted.schema.filters.single.optional(),
};

const mediaSortKeys = [
	"createdAt",
	"updatedAt",
	"title",
	"fileSize",
	"width",
	"height",
	"mimeType",
	"extension",
] as const;

const mediaSortSchema = <TKey extends string>(
	keys: readonly [TKey, ...TKey[]],
) =>
	z
		.array(
			z.object({
				key: z.enum(keys),
				direction: z.enum(["asc", "desc"]),
			}),
		)
		.optional();

const mediaGetMultipleQueryFormattedSchema = z.object({
	filter: z.strictObject(mediaFilterShape).optional(),
	filterOr: queryFormatted.schema.filterOr,
	sort: mediaSortSchema(mediaSortKeys),
	/** Audio transcripts, which lists otherwise leave out. */
	include: z.array(z.enum(["transcripts"])).optional(),
	page: queryFormatted.schema.page,
	perPage: queryFormatted.schema.perPage,
});

//* the admin library also filters and sorts by what's in the bin and who owns it
const mediaAdminGetMultipleQueryFormattedSchema =
	mediaGetMultipleQueryFormattedSchema.extend({
		filter: z
			.strictObject({
				...mediaFilterShape,
				isDeleted: queryFormatted.schema.filters.single.optional(),
				deletedBy: queryFormatted.schema.filters.union.optional(),
				ownership: queryFormatted.schema.filters.union.optional(),
				ownerId: queryFormatted.schema.filters.union.optional(),
			})
			.optional(),
		sort: mediaSortSchema([...mediaSortKeys, "deletedBy", "deletedAt"]),
	});

export const createMediaSchema = z.object({
	crop: mediaCropInputSchema.optional(),
	key: z.string().trim().meta({
		description: "The media key",
		example: "123e4567e89b12d3a456426614174000",
	}),
	folderId: z
		.number()
		.nullable()
		.meta({
			description: "The media folder ID",
			example: 1,
		})
		.optional(),
	fileName: z.string().trim().meta({
		description: "The filename",
		example: "funny-cats.jpg",
	}),
	origin: mediaOriginSchema.meta({
		description: "The provenance origin of the media item",
		example: "human",
	}),
	aiGenerationRequestId: z.string().trim().optional().meta({
		description: "The AI generation request ID to link to this media item",
		example: "123e4567-e89b-12d3-a456-426614174000",
	}),
	title: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Title value",
				}),
			}),
		)
		.optional(),
	alt: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Alt text value",
				}),
			}),
		)
		.optional(),
	description: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Description value",
				}),
			}),
		)
		.optional(),
	summary: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Summary value",
				}),
			}),
		)
		.optional(),
	transcript: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Transcript of the audio",
				}),
			}),
		)
		.optional(),
	width: z
		.number()
		.meta({
			description: "The image or video width",
			example: 100,
		})
		.optional(),
	height: z
		.number()
		.meta({
			description: "The image or video height",
			example: 100,
		})
		.optional(),
	duration: z
		.number()
		.nonnegative()
		.nullable()
		.meta({
			description: "The audio or video duration in seconds",
			example: 12.5,
		})
		.optional(),
	focalPoint: focalPointSchema.optional().meta({
		description: "The image focal point",
	}),
	blurHash: z
		.string()
		.trim()
		.meta({
			description: "The blur hash",
			example: "AQABAAAABAAAAgAA...",
		})
		.optional(),
	averageColor: z
		.string()
		.trim()
		.meta({
			description: "The average color",
			example: "rgba(255, 255, 255, 1)",
		})
		.optional(),
	base64: z
		.string()
		.trim()
		.nullable()
		.meta({
			description: "Tiny base64-encoded image placeholder",
			example:
				"data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoKAAcAAUAmJQBOgCH5AQAA",
		})
		.optional(),
	isDark: z
		.boolean()
		.meta({
			description: "Whether the image is dark",
			example: true,
		})
		.optional(),
	isLight: z
		.boolean()
		.meta({
			description: "Whether the image is light",
			example: true,
		})
		.optional(),
	posterId: z
		.number()
		.nullable()
		.meta({
			description: "The poster media ID",
			example: 1,
		})
		.optional(),
	owned: z
		.boolean()
		.meta({
			description:
				"Makes the media personal to you. It must be private and outside folders, and stays out of the media library until you add it to the library.",
			example: false,
		})
		.optional(),
});

export const updateMediaSchema = z.object({
	crop: mediaCropInputSchema.nullable().optional(),
	key: z
		.string()
		.trim()
		.meta({
			description: "The media key",
			example: "123e4567e89b12d3a456426614174000",
		})
		.optional(),
	public: z
		.boolean()
		.meta({
			description: "Whether the media is public",
			example: true,
		})
		.optional(),
	origin: mediaOriginSchema.optional().meta({
		description: "The provenance origin of the media item",
		example: "ai_generated",
	}),
	aiGenerationRequestId: z.string().trim().optional().meta({
		description: "The AI generation request ID to link to this media item",
		example: "123e4567-e89b-12d3-a456-426614174000",
	}),
	folderId: z
		.number()
		.nullable()
		.meta({
			description: "The media folder ID",
			example: 1,
		})
		.optional(),
	fileName: z
		.string()
		.trim()
		.meta({
			description: "The filename",
			example: "funny-cats.jpg",
		})
		.optional(),
	title: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Title value",
				}),
			}),
		)
		.optional(),
	alt: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Alt text value",
				}),
			}),
		)
		.optional(),
	description: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Description value",
				}),
			}),
		)
		.optional(),
	summary: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Summary value",
				}),
			}),
		)
		.optional(),
	transcript: z
		.array(
			z.object({
				localeCode: z
					.string()
					.trim()
					.nullable()
					.meta({ description: "Locale code", example: "en" }),
				value: z.string().trim().nullable().meta({
					description: "Transcript of the audio",
				}),
			}),
		)
		.optional(),
	width: z
		.number()
		.nullable()
		.meta({
			description: "The image or video width",
			example: 100,
		})
		.optional(),
	height: z
		.number()
		.nullable()
		.meta({
			description: "The image or video height",
			example: 100,
		})
		.optional(),
	duration: z
		.number()
		.nonnegative()
		.nullable()
		.meta({
			description: "The audio or video duration in seconds",
			example: 12.5,
		})
		.optional(),
	focalPoint: focalPointSchema.nullable().optional().meta({
		description: "The image focal point",
	}),
	blurHash: z
		.string()
		.trim()
		.nullable()
		.meta({
			description: "The blur hash",
			example: "AQABAAAABAAAAgAA...",
		})
		.optional(),
	averageColor: z
		.string()
		.trim()
		.nullable()
		.meta({
			description: "The average color",
			example: "rgba(255, 255, 255, 1)",
		})
		.optional(),
	base64: z
		.string()
		.trim()
		.nullable()
		.meta({
			description: "Tiny base64-encoded image placeholder",
			example:
				"data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoKAAcAAUAmJQBOgCH5AQAA",
		})
		.optional(),
	isDark: z
		.boolean()
		.nullable()
		.meta({
			description: "Whether the image is dark",
			example: true,
		})
		.optional(),
	isLight: z
		.boolean()
		.nullable()
		.meta({
			description: "Whether the image is light",
			example: true,
		})
		.optional(),
	isDeleted: z
		.boolean()
		.meta({
			description: "Whether the media is deleted",
			example: true,
		})
		.optional(),
	posterId: z
		.number()
		.nullable()
		.meta({
			description: "The poster media ID",
			example: 1,
		})
		.optional(),
});

export const controllerSchemas = {
	getMultiple: {
		query: {
			string: mediaAdminGetMultipleQueryStringSchema,
			formatted: mediaAdminGetMultipleQueryFormattedSchema,
		},
		params: undefined,
		body: undefined,
		response: z.array(mediaListItemResponseSchema),
	} satisfies ControllerSchema,
	getSingle: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().trim().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: mediaResponseSchema,
	} satisfies ControllerSchema,
	requestDownload: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().trim().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: z.object({
			url: z.string().meta({
				description: "A direct download URL for the media item",
			}),
		}),
	} satisfies ControllerSchema,
	deleteSingle: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().trim().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: undefined,
	} satisfies ControllerSchema,
	deleteSinglePermanently: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().trim().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: undefined,
	} satisfies ControllerSchema,
	deleteMultiplePermanently: {
		body: z.object({
			ids: z.array(z.number()).meta({
				description: "The media IDs",
				example: [1, 2, 3],
			}),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: undefined,
	} satisfies ControllerSchema,
	deleteBatch: {
		body: z.object({
			folderIds: z.array(z.number()).meta({
				description: "The media folder IDs",
				example: [1, 2, 3],
			}),
			mediaIds: z.array(z.number()).meta({
				description: "The media IDs",
				example: [1, 2, 3],
			}),
			recursiveMedia: z.boolean().meta({
				description: "Whether to delete all media in the folder",
				default: false,
				example: true,
			}),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: undefined,
	} satisfies ControllerSchema,
	restoreMultiple: {
		body: z.object({
			ids: z.array(z.number()).meta({
				description: "The media IDs",
				example: [1, 2, 3],
			}),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: undefined,
	} satisfies ControllerSchema,
	moveFolder: {
		body: z.object({
			folderId: z.number().nullable().meta({
				description: "The media folder ID",
				example: 1,
			}),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().trim().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: undefined,
	} satisfies ControllerSchema,
	addToLibrary: {
		body: z.object({
			public: z.boolean().meta({
				description: "Whether the media is public once it's in the library",
				example: false,
			}),
			folderId: z
				.number()
				.nullable()
				.meta({
					description: "The media folder ID",
					example: 1,
				})
				.optional(),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().trim().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: undefined,
	} satisfies ControllerSchema,
	updateSingle: {
		body: updateMediaSchema,

		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: undefined,
	} satisfies ControllerSchema,
	clearSingleProcessed: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: z.object({
			id: z.string().meta({
				description: "The media ID",
				example: 1,
			}),
		}),
		response: undefined,
	} satisfies ControllerSchema,
	clearAllProcessed: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: undefined,
	} satisfies ControllerSchema,
	createUploadSession: {
		body: z.object({
			fileName: z.string().trim().meta({
				description: "The file name",
				example: "funny-cats.jpg",
			}),
			mimeType: z.string().trim().meta({
				description: "The media's mime type",
				example: "image/jpeg",
			}),
			size: z.number().nonnegative().meta({
				description: "The file size in bytes",
				example: 10485760,
			}),
			public: z.boolean().meta({
				description: "Whether the media is public",
				example: true,
			}),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: uploadSessionResponseSchema,
	} satisfies ControllerSchema,
	getUploadSession: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: uploadSessionParamsSchema,
		response: getUploadSessionResponseSchema,
	} satisfies ControllerSchema,
	getUploadPartUrls: {
		body: z.object({
			partNumbers: z.array(z.number().int().positive()).min(1),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: uploadSessionParamsSchema,
		response: z.object({
			parts: z.array(
				z.object({
					partNumber: z.number().int().positive(),
					url: z.string(),
					headers: z.record(z.string(), z.string()).optional(),
				}),
			),
		}),
	} satisfies ControllerSchema,
	completeUploadSession: {
		body: z.object({
			parts: z.array(uploadPartSchema).min(1).optional(),
		}),
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: uploadSessionParamsSchema,
		response: z.object({
			key: z.string(),
		}),
	} satisfies ControllerSchema,
	abortUploadSession: {
		body: undefined,
		query: {
			string: undefined,
			formatted: undefined,
		},
		params: uploadSessionParamsSchema,
		response: undefined,
	} satisfies ControllerSchema,
	createSingle: {
		body: createMediaSchema,

		query: {
			string: undefined,
			formatted: undefined,
		},
		params: undefined,
		response: mediaResponseSchema,
	} satisfies ControllerSchema,
	content: {
		resolveUrl: {
			body: undefined,
			query: {
				string: z.object({
					preset: z
						.string()
						.trim()
						.meta({
							description: "An image preset to apply",
							example: "thumbnail-small",
						})
						.optional(),
					format: z
						.enum(["jpeg", "png", "webp", "avif"])
						.meta({
							description: "The format to convert an image to",
							example: "webp",
						})
						.optional(),
				}),
				formatted: undefined,
			},
			params: z.object({
				id: z.string().trim().meta({
					description: "The media ID",
					example: 1,
				}),
			}),
			response: z.object({
				url: z.string().meta({
					description: "The URL of the media",
					example:
						"https://example.com/cdn/123e4567-e89b-12d3-a456-426614174000/placeholder-image.png?preset=thumbnail-small&format=webp",
				}),
			}),
		},
		getSingle: {
			body: undefined,
			query: {
				string: z.object({
					locale: contentLocaleSchema.optional(),
					fallbackLocale: contentFallbackLocaleSchema.optional(),
				}),
				formatted: undefined,
			},
			params: z.object({
				id: z.string().trim().meta({
					description: "The media ID",
					example: 1,
				}),
			}),
			response: publicMediaResponseSchemas.single,
		} satisfies ControllerSchema,
		getMultiple: {
			query: {
				string: mediaGetMultipleQueryStringSchema.extend({
					locale: contentLocaleSchema.optional(),
					fallbackLocale: contentFallbackLocaleSchema.optional(),
					perPage: queryString.schema.contentPerPage,
				}),
				formatted: mediaGetMultipleQueryFormattedSchema.extend({
					perPage: queryFormatted.schema.contentPerPage,
				}),
			},
			params: undefined,
			body: undefined,
			response: z.array(publicMediaResponseSchemas.listItem),
		} satisfies ControllerSchema,
	},
};

export type GetMultipleQueryParams = z.infer<
	typeof controllerSchemas.getMultiple.query.formatted
>;
export type ContentGetMultipleQueryParams = z.infer<
	typeof controllerSchemas.content.getMultiple.query.formatted
>;
