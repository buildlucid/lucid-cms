import { Readable } from "node:stream";
import z from "zod";
import { actorSchema } from "../../permission/actor.js";
import { idempotencyKeySchema, sourceSchema } from "../ai/schema.js";

/** File sources accepted by the media toolkit. Streams require their exact byte size. */
export const fileSchema = z.union([
	z
		.instanceof(File)
		.refine((file) => file.name.trim().length > 0, "Provide a filename."),
	z.object({
		fileName: z.string().trim().min(1),
		mimeType: z.string().trim().optional(),
		body: z.instanceof(Uint8Array),
	}),
	z.object({
		fileName: z.string().trim().min(1),
		mimeType: z.string().trim().optional(),
		body: z.union([
			z.instanceof(Readable),
			z.instanceof(ReadableStream<Uint8Array>),
		]),
		size: z.number().int().nonnegative(),
	}),
]);

export const originSchema = z.enum(["human", "ai_generated", "ai_modified"]);

/** Reads with a user actor's media permissions and visibility, defaulting to the system. */
export const mediaActorSchema = actorSchema.default({ type: "system" });

/** Limits reads to library media, as the content API does, leaving out personal and system media. */
export const libraryOnlySchema = z.boolean().default(false);

export const translationsSchema = z.array(
	z.object({
		localeCode: z.string().trim().min(1).nullable(),
		value: z.string().trim().nullable(),
	}),
);

export const focalPointSchema = z.object({
	x: z.number().min(0).max(1),
	y: z.number().min(0).max(1),
});

export const fileMetadataSchema = z.strictObject({
	width: z.number().positive().optional(),
	height: z.number().positive().optional(),
	duration: z.number().nonnegative().nullable().optional(),
	focalPoint: focalPointSchema.optional(),
	blurHash: z.string().trim().optional(),
	averageColor: z.string().trim().optional(),
	base64: z.string().trim().nullable().optional(),
	isDark: z.boolean().optional(),
	isLight: z.boolean().optional(),
});

export const uploadValidationSchema = z.object({
	maxBytes: z.number().int().nonnegative().optional(),
	mimeTypes: z
		.array(
			z
				.string()
				.trim()
				.toLowerCase()
				.regex(/^[a-z0-9!#$&^_.+-]+\/(?:[a-z0-9!#$&^_.+-]+|\*)$/),
		)
		.min(1)
		.optional(),
});

export const generationSchema = z.object({
	/** Attributes the generation and checks a user actor's permissions. */
	actor: actorSchema,
	source: sourceSchema,
	/** Groups calls in AI usage. */
	sessionId: z.uuid().optional(),
});

export const savedGenerationSchema = generationSchema.extend({
	/** Preferred model from `toolkit.ai.getModels`. Falls back to the default. */
	model: z.string().trim().min(1).max(200).optional(),
	/** Allow unauthenticated file access. Defaults to false. */
	public: z.boolean().default(false),
	folderId: z.number().int().positive().nullable().optional(),
	title: translationsSchema.optional(),
	/** Reuses the generation on retry. Each call saves its own media. */
	idempotencyKey: idempotencyKeySchema.optional(),
});
