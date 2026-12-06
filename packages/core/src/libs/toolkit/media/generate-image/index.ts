import type z from "zod";
import type generateMedia from "../../../../services/ai/features/generate-media.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import hasAccess from "../../../permission/has-access.js";
import { runToolkitService } from "../../utils.js";
import { inputSchema } from "./schema.js";

export type ToolkitMediaGenerateImageInput = z.input<typeof inputSchema>;
/** Created media ID and generation usage. */
export type ToolkitMediaGenerateResult = NonNullable<
	Awaited<ReturnType<typeof generateMedia>>["data"]
>;

/** Generates an image with Lucid AI and saves it as library media. Defaults to private. */
const generateImage = (
	context: ServiceContext,
	input: ToolkitMediaGenerateImageInput,
): ServiceResponse<ToolkitMediaGenerateResult> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async ({
			actor,
			source,
			sessionId,
			idempotencyKey,
			model,
			public: isPublic,
			folderId,
			title,
			alt,
			...generation
		}) => {
			const [{ default: resolveActorUser }, { default: generateMedia }] =
				await Promise.all([
					import("../../../../services/users/helpers/resolve-actor-user.js"),
					import("../../../../services/ai/features/generate-media.js"),
				]);

			const userRes = await resolveActorUser(context, { actor });
			if (userRes.error) return userRes;
			if (
				!hasAccess({
					user: userRes.data,
					requiredPermissions: [
						Permissions.AiGenerateImages,
						Permissions.MediaCreate,
					],
				})
			) {
				return {
					error: {
						status: 403,
						message: copy("server:core.toolkit.actor.permission.denied"),
					},
					data: undefined,
				};
			}

			return generateMedia(context, {
				actor: userRes.data,
				agentRunId: actor.agentRunId,
				source,
				sessionId,
				idempotencyKey,
				model,
				generation: { type: "image", ...generation },
				media: { public: isPublic, folderId, title, alt },
			});
		},
		name: {
			key: "core.toolkit.media.generate-image.error.name",
			defaultMessage: "Media Toolkit Error",
		},
		message: {
			key: "core.toolkit.media.generate-image.error.message",
			defaultMessage: "Lucid toolkit could not generate the image.",
		},
	});

export default generateImage;
