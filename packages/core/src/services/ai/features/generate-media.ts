import { randomUUID } from "node:crypto";
import { mediaGenerationFeatures } from "../../../libs/config/ai-features.js";
import { copy } from "../../../libs/i18n/index.js";
import type {
	MediaAudioGenerateV1Request,
	MediaImageGenerateV1Request,
} from "../../../libs/lucid-remote/services/generate-cms-ai/type.js";
import type { LucidActor } from "../../../types/hono.js";
import type { MediaGenerationType } from "../../../types/response.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import checkFolderAccess from "../../media-folders/checks/check-folder-access.js";
import uploadSingle from "../../media/upload-single.js";
import audioGenerationRequest from "../helpers/audio-generation-request.js";
import downloadGeneratedMedia from "../helpers/download-generated-media.js";
import generationUsage, {
	type GenerationUsage,
} from "../helpers/generation-usage.js";
import imageGenerationSettings from "../helpers/image-generation-settings.js";
import preferredMediaModel from "../helpers/preferred-media-model.js";
import startMediaGeneration from "../helpers/start-media-generation.js";
import waitForMediaCompletion from "../helpers/wait-for-media-completion.js";

/** Generation deadline by media type. */
const GENERATION_TIMEOUT_MS = {
	image: 180_000,
	audio: 300_000,
} satisfies Record<MediaGenerationType, number>;
const DOWNLOAD_TIMEOUT_MS = 60_000;

type Translations = { localeCode: string | null; value: string | null }[];

/**
 * Generates and saves an image or audio file to the library, recording usage under `source`.
 * @remarks Callers check permissions first. Unsupported model preferences fall back to defaults. Retry
 * with the same `idempotencyKey` to reuse a generation that already started.
 */
const generateMedia: ServiceFn<
	[
		{
			actor: LucidActor;
			/** Toolkit usage source. */
			source: string;
			agentRunId?: string;
			/** Groups calls in AI usage. */
			sessionId?: string;
			idempotencyKey?: string;
			model?: string;
			generation:
				| {
						type: "image";
						prompt: string;
						aspectRatio?: string;
						resolution?: string;
						quality?: string;
						outputFormat?: string;
				  }
				| {
						type: "audio";
						script: string;
						/** Delivery instructions, for models that take them. */
						instructions?: string;
						voice?: string;
				  };
			media: {
				public: boolean;
				folderId?: number | null;
				title?: Translations;
				alt?: Translations;
			};
		},
	],
	{ id: number; usage: GenerationUsage }
> = async (context, props) => {
	const { actor, generation } = props;
	//* Check the destination before starting a billable generation.
	const folder = await checkFolderAccess(context, {
		folderId: props.media.folderId,
	});
	if (folder.error) return folder;

	let request: MediaImageGenerateV1Request | MediaAudioGenerateV1Request;
	if (generation.type === "image") {
		const model = await preferredMediaModel(context, {
			type: "image",
			model: props.model,
		});
		if (model.error) return model;

		request = {
			feature: mediaGenerationFeatures.image.feature,
			sessionId: props.sessionId,
			input: [
				{ type: "text", role: "user-instruction", value: generation.prompt },
			],
			context: {},
			generation: imageGenerationSettings(model.data, generation),
		};
	} else {
		const model = await preferredMediaModel(context, {
			type: "audio",
			model: props.model,
		});
		if (model.error) return model;
		if (generation.script.length > model.data.maxCharacters) {
			return {
				error: {
					type: "basic",
					status: 400,
					message: copy("server:agent.media.generate.script.too.long", {
						data: {
							length: generation.script.length,
							max: model.data.maxCharacters,
						},
					}),
				},
				data: undefined,
			};
		}

		request = {
			feature: mediaGenerationFeatures.audio.feature,
			sessionId: props.sessionId,
			...audioGenerationRequest(model.data, generation),
		};
	}

	const started = await startMediaGeneration(context, {
		request,
		idempotencyKey: props.idempotencyKey ?? randomUUID(),
		userId: actor.id,
		source: props.source,
	});
	if (started.error) return started;

	const completed = await waitForMediaCompletion(context, {
		requestId: started.data.requestId,
		user: actor,
		signal: AbortSignal.timeout(GENERATION_TIMEOUT_MS[generation.type]),
	});
	if (completed.error) return completed;

	const { output, usage } = completed.data;
	const bytes = await downloadGeneratedMedia(context, {
		storageKey: output.storageKey,
		type: generation.type,
		signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
	});
	if (bytes.error) return bytes;

	//* Write the file before opening the upload transaction.
	const saved = await uploadSingle(context, {
		...props.media,
		actor:
			actor.id === null ? { type: "internal" } : { type: "user", user: actor },
		userId: actor.id,
		agentRunId: props.agentRunId,
		origin: "ai_generated",
		aiGenerationRequestId: completed.data.requestId,
		file: {
			fileName: `${output.id}.${output.extension}`,
			mimeType: output.mimeType,
			body: bytes.data,
		},
	});
	if (saved.error) return saved;

	return {
		error: undefined,
		data: {
			id: saved.data.id,
			usage: generationUsage(usage),
		},
	};
};

export default generateMedia;
