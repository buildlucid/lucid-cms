import type {
	AiGeneratedContent,
	MediaAltGenerateResponse,
} from "@lucidcms/types";
import z from "zod";
import { copy } from "../../../libs/i18n/index.js";
import { generatedContentSchema } from "../../../libs/lucid-remote/schema/generated-content.js";
import type { MediaAltGenerateV1Request } from "../../../libs/lucid-remote/services/generate-cms-ai/type.js";
import { generateCmsAi } from "../../../libs/lucid-remote/services/index.js";
import {
	cmsAiActor,
	isCmsAiGenerateAcceptedData,
	isCmsAiGenerateCompletedData,
} from "../../../libs/lucid-remote/utils.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import handleRemoteError from "../../connection/helpers/handle-remote-error.js";
import getAccessToken from "../../connection/token-manager.js";
import checkFeatureEnabled from "../checks/check-feature-enabled.js";
import storeFailedGeneration from "../storage/store-failed-generation.js";
import storeGeneration from "../storage/store-generation.js";

/** Generates alt text for an image in the requested locales and records its usage. */
const mediaAltGenerate: ServiceFn<
	[
		{
			sessionId?: string;
			instructions?: string;
			previousResponses?: {
				instructions?: string;
				output: AiGeneratedContent<string>;
			}[];
			image: {
				data: string;
				mimeType: "image/webp";
				detail: "low" | "high" | "auto";
				filename?: string;
			};
			media: {
				id?: string | number;
				name?: string | Record<string, string>;
				alt?: string | Record<string, string>;
			};
			locale: {
				source?: string;
				target: string[] | null;
			};
			/** Null for the system. */
			userId: number | null;
			/** Toolkit usage source. */
			source?: string;
		},
	],
	MediaAltGenerateResponse
> = async (context, props) => {
	const featureEnabledRes = await checkFeatureEnabled(context, {
		feature: "altGeneration",
	});
	if (featureEnabledRes.error) return featureEnabledRes;

	const requestStartedAt = Date.now();
	const accessTokenRes = await getAccessToken(context, {});
	if (accessTokenRes.error) return accessTokenRes;

	const input: MediaAltGenerateV1Request["input"] = [];

	if (props.instructions) {
		input.push({
			type: "text",
			role: "user-instruction",
			value: props.instructions,
		});
	}

	input.push({
		type: "image",
		role: "source-image",
		image: {
			type: "base64",
			data: props.image.data,
			mimeType: props.image.mimeType,
			detail: props.image.detail,
			filename: props.image.filename,
		},
	});

	const request: MediaAltGenerateV1Request = {
		feature: {
			key: "media.alt.generate",
			version: "v1",
		},
		sessionId: props.sessionId,
		input,
		context: {
			locale: props.locale,
			media: props.media,
			previousResponses: props.previousResponses?.map((response) => ({
				instruction: response.instructions,
				output: response.output,
			})),
		},
	};

	const generateRes = await generateCmsAi(context, {
		accessToken: accessTokenRes.data.accessToken,
		actor: cmsAiActor(props.userId),
		request,
	});
	if (generateRes.error) {
		await handleRemoteError(
			context,
			generateRes.error,
			accessTokenRes.data.grantEncrypted,
		);
		return generateRes;
	}
	const responseData = generateRes.data.json.data;

	//* This feature is sync-mode only; this guard is proofing against a remote contract mismatch and should never run.
	if (isCmsAiGenerateAcceptedData(responseData)) {
		const errorMessage = context.translate(
			"server:core.routes.ai.generate.error.message",
		);
		const storeRes = await storeFailedGeneration(context, {
			lucidRemoteConnectionId: accessTokenRes.data.lucidRemoteConnectionId,
			userId: props.userId,
			source: props.source,
			requestId: responseData.requestId,
			feature: request.feature,
			session: { type: "media-alt", id: props.sessionId },
			requestStartedAt,
			errorMessage,
		});
		if (storeRes.error) return storeRes;

		return {
			error: {
				type: "basic",
				status: 502,
				message: copy("server:core.routes.ai.generate.error.message"),
			},
			data: undefined,
		};
	}

	if (!isCmsAiGenerateCompletedData(responseData)) {
		return {
			error: {
				type: "basic",
				status: 502,
				message: copy("server:core.routes.ai.generate.error.message"),
			},
			data: undefined,
		};
	}

	const outputParse = generatedContentSchema(
		z.string(),
		props.locale.target,
	).safeParse(responseData.output);
	if (!outputParse.success) {
		const storeRes = await storeGeneration(context, {
			lucidRemoteConnectionId: accessTokenRes.data.lucidRemoteConnectionId,
			userId: props.userId,
			source: props.source,
			response: responseData,
			session: { type: "media-alt", id: props.sessionId },
			requestStartedAt,
			status: "failed",
			errorMessage: context.translate(
				"server:core.routes.ai.generate.error.message",
			),
		});
		if (storeRes.error) return storeRes;

		return {
			error: {
				type: "basic",
				status: 502,
				message: copy("server:core.routes.ai.generate.error.message"),
			},
			data: undefined,
		};
	}

	const storeRes = await storeGeneration(context, {
		lucidRemoteConnectionId: accessTokenRes.data.lucidRemoteConnectionId,
		userId: props.userId,
		source: props.source,
		response: responseData,
		session: { type: "media-alt", id: props.sessionId },
		requestStartedAt,
	});
	if (storeRes.error) return storeRes;

	return {
		error: undefined,
		data: {
			mode: responseData.mode,
			requestId: responseData.requestId,
			feature: {
				key: "media.alt.generate",
				version: "v1",
			},
			output: outputParse.data,
			usage: responseData.usage,
		},
	};
};

export default mediaAltGenerate;
