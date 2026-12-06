import { parseSourceHtml } from "@lucidcms/richtext/server";
import z from "zod";
import {
	controllerSchemas,
	requestDocumentInputSchema,
} from "../../../schemas/requests.js";
import { richTextJsonSchema } from "../../../schemas/shared/rich-text.js";
import { actorSchema } from "../../permission/actor.js";

export const requestReadSchema = z.strictObject({
	/** Reads as this user, with their live permissions. Defaults to a trusted system read. */
	actor: actorSchema.default({ type: "system" }),
});

export const requestWriteSchema = z.strictObject({
	id: z.number().int().positive(),
	/** Use a system actor for scripts, or a user actor to check that user's current permissions. */
	actor: actorSchema,
});

export const requestDocumentSchema = requestWriteSchema.extend({
	collectionKey: requestDocumentInputSchema.shape.collectionKey,
	documentId: requestDocumentInputSchema.shape.documentId,
});

export const requestCommentSchema = requestWriteSchema.extend({
	/** ID of the comment, as returned by `comments.createSingle` or listed in `getSingle` events. */
	commentId: z.number().int().positive(),
});

/** HTML, eg. `<p>Looks good</p>`, or rich text JSON. Mention someone with `<span data-lucid-mention data-lucid-user-id="1"></span>`. */
export const requestBodySchema = z.union([
	z
		.string()
		.trim()
		.min(1)
		.transform((html) => parseSourceHtml(html)),
	richTextJsonSchema,
]);

const { body: createBody } = controllerSchemas.createSingle;

/** The title, description and reviewers of a new request, shared by `requests.createSingle` and the documents toolkit's create, update and patch. */
export const requestDetailsSchema = z.strictObject({
	title: createBody.shape.title,
	description: requestBodySchema.optional(),
	/** People asked to review, who must be able to read the request. */
	reviewerIds: createBody.shape.reviewerIds,
});
