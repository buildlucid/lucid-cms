import type z from "zod";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import { Permissions } from "../../../permission/definitions.js";
import hasAccess from "../../../permission/has-access.js";
import { runToolkitService } from "../../utils.js";
import type { ToolkitMediaGenerateResult } from "../generate-image/index.js";
import { inputSchema } from "./schema.js";

export type ToolkitMediaGenerateAudioInput = z.input<typeof inputSchema>;

/** Speaks a script with Lucid AI and saves the audio as library media. Defaults to private. */
const generateAudio = (
	context: ServiceContext,
	input: ToolkitMediaGenerateAudioInput,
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
						Permissions.AiGenerateAudio,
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
				generation: { type: "audio", ...generation },
				media: { public: isPublic, folderId, title },
			});
		},
		name: {
			key: "core.toolkit.media.generate-audio.error.name",
			defaultMessage: "Media Toolkit Error",
		},
		message: {
			key: "core.toolkit.media.generate-audio.error.message",
			defaultMessage: "Lucid toolkit could not generate the audio.",
		},
	});

export default generateAudio;
