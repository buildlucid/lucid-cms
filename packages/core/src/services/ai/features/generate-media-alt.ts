import { copy } from "../../../libs/i18n/index.js";
import type { LucidActor } from "../../../types/hono.js";
import type { MediaTranslationMap } from "../../../types/response.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import getSingle from "../../media/get-single.js";
import readInlineImage from "../../media/helpers/read-inline-image.js";
import checkFeatureEnabled from "../checks/check-feature-enabled.js";
import generationUsage, {
	type GenerationUsage,
} from "../helpers/generation-usage.js";
import mediaAltGenerate from "./media-alt-generate.js";

const IMAGE_TIMEOUT_MS = 60_000;

/** Localized media text, omitting empty values. */
const describedText = (text: MediaTranslationMap) => {
	if (text === null) return undefined;
	if (typeof text === "string") return text;

	return Object.fromEntries(
		Object.entries(text).flatMap(([locale, value]) =>
			value === null ? [] : [[locale, value]],
		),
	);
};

/**
 * Prepares a stored image on the server and returns localized alt text. Records usage under `source`.
 * @remarks Callers check permissions first. Formats other than WebP need a delivery adapter that can
 * convert them.
 */
const generateMediaAlt: ServiceFn<
	[
		{
			id: number;
			actor: LucidActor;
			/** Toolkit usage source. */
			source: string;
			/** Groups calls in AI usage. */
			sessionId?: string;
			instructions?: string;
			/** Defaults to all locales, or one unlocalized value when none exist. */
			locales?: string[];
		},
	],
	{
		/** Alt text for each locale, in the form media translations are saved in. */
		alt: { localeCode: string | null; value: string }[];
		usage: GenerationUsage;
	}
> = async (context, props) => {
	const { actor } = props;
	//* checked before the image is read, as well as by the generation itself
	const featureEnabledRes = await checkFeatureEnabled(context, {
		feature: "altGeneration",
	});
	if (featureEnabledRes.error) return featureEnabledRes;

	const mediaRes = await getSingle(context, {
		id: props.id,
		actor:
			actor.id === null ? { type: "internal" } : { type: "user", user: actor },
	});
	if (mediaRes.error) return mediaRes;

	const media = mediaRes.data;
	if (media.type !== "image") {
		return {
			error: {
				type: "basic",
				status: 415,
				message: copy("server:core.ai.media.alt.image.required"),
			},
			data: undefined,
		};
	}

	const image = await readInlineImage(context, {
		source: media,
		signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
	});
	if (image.error) return image;
	if (image.data.type !== "image" || image.data.mimeType !== "image/webp") {
		return {
			error: {
				type: "basic",
				status: 415,
				message: copy("server:core.ai.media.alt.image.unsupported"),
			},
			data: undefined,
		};
	}

	const { localization } = context.config;
	const locales =
		props.locales ?? localization.locales.map((locale) => locale.code);
	const generated = await mediaAltGenerate(context, {
		sessionId: props.sessionId,
		instructions: props.instructions,
		image: {
			data: image.data.buffer.toString("base64"),
			mimeType: "image/webp",
			detail: "low",
			filename: media.fileName ?? undefined,
		},
		media: {
			id: media.id,
			name: describedText(media.title),
			alt: describedText(media.alt),
		},
		locale: {
			source: localization.defaultLocale ?? undefined,
			target: locales.length > 0 ? locales : null,
		},
		userId: actor.id,
		source: props.source,
	});
	if (generated.error) return generated;

	const { output, usage } = generated.data;
	return {
		error: undefined,
		data: {
			alt:
				output.kind === "translations"
					? Object.entries(output.translations).map(([localeCode, value]) => ({
							localeCode,
							value,
						}))
					: [{ localeCode: localization.defaultLocale, value: output.value }],
			usage: generationUsage(usage),
		},
	};
};

export default generateMediaAlt;
