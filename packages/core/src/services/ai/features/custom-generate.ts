import type z from "zod";
import constants from "../../../constants/constants.js";
import { copy } from "../../../libs/i18n/index.js";
import logger from "../../../libs/logger/index.js";
import type { CustomGenerateV1Request } from "../../../libs/lucid-remote/services/generate-cms-ai/type.js";
import { generateCmsAi } from "../../../libs/lucid-remote/services/index.js";
import {
	cmsAiActor,
	isCmsAiGenerateCompletedData,
} from "../../../libs/lucid-remote/utils.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import handleRemoteError from "../../connection/helpers/handle-remote-error.js";
import getAccessToken from "../../connection/token-manager.js";
import checkFeatureEnabled from "../checks/check-feature-enabled.js";
import generationUsage, {
	type GenerationUsage,
} from "../helpers/generation-usage.js";
import storeGeneration from "../storage/store-generation.js";

/** Parsed output or a validation error. */
type ParsedOutput<Output> =
	| { success: true; data: Output }
	| { success: false; error: z.ZodError };

/**
 * Generates text or data and records usage against `source` without storing the output. Validation
 * failures are recorded as failed generations.
 */
const customGenerate = async <Output extends { model: string }>(
	context: ServiceContext,
	props: {
		userId: number | null;
		/** Toolkit usage source. */
		source: string;
		instructions?: string;
		prompt: string;
		output: CustomGenerateV1Request["output"];
		parse: (output: Record<string, unknown>) => Promise<ParsedOutput<Output>>;
		model?: string;
		maxOutputTokens?: number;
		/** Groups calls in AI usage. */
		sessionId?: string;
		idempotencyKey?: string;
	},
): ServiceResponse<{ output: Output; usage: GenerationUsage }> => {
	const featureEnabledRes = await checkFeatureEnabled(context, {
		feature: "customGeneration",
	});
	if (featureEnabledRes.error) return featureEnabledRes;

	const requestStartedAt = Date.now();
	const tokenRes = await getAccessToken(context, {});
	if (tokenRes.error) return tokenRes;

	const request: CustomGenerateV1Request = {
		feature: { key: "custom.generate", version: "v1" },
		sessionId: props.sessionId,
		input: [
			...(props.instructions
				? [
						{
							type: "text" as const,
							role: "instructions" as const,
							value: props.instructions,
						},
					]
				: []),
			{ type: "text", role: "prompt", value: props.prompt },
		],
		generation: {
			model: props.model,
			maxOutputTokens: props.maxOutputTokens,
		},
		output: props.output,
	};

	const generateRes = await generateCmsAi(context, {
		accessToken: tokenRes.data.accessToken,
		actor: cmsAiActor(props.userId),
		request,
		idempotencyKey: props.idempotencyKey,
	});
	if (generateRes.error) {
		await handleRemoteError(
			context,
			generateRes.error,
			tokenRes.data.grantEncrypted,
		);
		return generateRes;
	}

	const response = generateRes.data.json.data;
	//* Custom generation must return a completed response.
	if (!isCmsAiGenerateCompletedData(response)) {
		return {
			error: {
				type: "basic",
				status: 502,
				key: "ai_output_invalid",
				message: copy("server:core.ai.custom.output.invalid"),
			},
			data: undefined,
		};
	}

	const parsed = await props.parse(response.output);
	const storeRes = await storeGeneration(context, {
		lucidRemoteConnectionId: tokenRes.data.lucidRemoteConnectionId,
		userId: props.userId,
		session: { type: "custom", id: props.sessionId },
		source: props.source,
		usageOnly: true,
		response,
		requestStartedAt,
		...(parsed.success
			? {}
			: {
					status: "failed" as const,
					errorMessage: context.translate(
						"server:core.ai.custom.output.invalid",
					),
				}),
	});
	if (storeRes.error) return storeRes;
	if (!parsed.success) {
		return {
			error: {
				type: "basic",
				status: 502,
				key: "ai_output_invalid",
				message: copy("server:core.ai.custom.output.invalid"),
				zod: parsed.error,
			},
			data: undefined,
		};
	}

	if (props.model && parsed.data.model !== props.model) {
		logger.warn({
			message: `"${props.source}" asked Lucid AI for the model "${props.model}", which is retired or not available to this organization. "${parsed.data.model}" ran instead.`,
			scope: constants.logScopes.ai,
			dedupeKey: `custom-generation-model:${props.source}:${props.model}:${parsed.data.model}`,
		});
	}

	return {
		error: undefined,
		data: {
			output: parsed.data,
			usage: generationUsage(response.usage),
		},
	};
};

export default customGenerate;
