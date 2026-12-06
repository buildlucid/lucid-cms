import type { MediaResolveUrlOptions } from "@lucidcms/types";
import formatter from "../../libs/formatters/index.js";
import { toDeliveryFile } from "../../libs/formatters/media.js";
import { copy } from "../../libs/i18n/index.js";
import { MediaRepository } from "../../libs/repositories/index.js";
import type { MediaUrl } from "../../types/response.js";
import { getBaseUrl } from "../../utils/helpers/index.js";
import {
	canAccessMedia,
	getMediaOwnership,
	type MediaActor,
	resolveDeliveryUrl,
	resolveProcessingRequest,
} from "../../utils/media/index.js";
import type { ServiceFn } from "../../utils/services/types.js";

/** Resolves the URL a media item, poster or crop is shown at, with an optional image preset or format. */
const resolveUrl: ServiceFn<
	[
		{
			id: number;
			options: MediaResolveUrlOptions;
			actor: MediaActor;
		},
	],
	MediaUrl
> = async (context, data) => {
	const baseUrl = getBaseUrl(context);

	const Media = new MediaRepository(context.db);

	const mediaRes = await Media.selectSingleActivePresentationById({
		id: data.id,
	});
	if (mediaRes.error) return mediaRes;

	//* media in the bin isn't shown on websites, so it has no URL to give
	if (
		!mediaRes.data ||
		formatter.formatBoolean(mediaRes.data.is_deleted) ||
		!canAccessMedia({
			actor: data.actor,
			ownership: getMediaOwnership(mediaRes.data),
			action: "read",
		})
	) {
		return {
			error: {
				type: "basic",
				status: 404,
				code: "media_not_found",
				message: copy("server:core.media.not.found.message"),
			},
			data: undefined,
		};
	}

	const file = toDeliveryFile(mediaRes.data, { binned: false });

	if (mediaRes.data.type !== "image") {
		return {
			error: undefined,
			data: {
				url: resolveDeliveryUrl({
					context,
					file,
					url: baseUrl,
				}),
			},
		};
	}

	const processingRequest = resolveProcessingRequest({
		presets: context.config.media.images.presets,
		allowFormatQuery: context.config.media.images.allowFormatQuery,
		query: data.options,
	});

	if (!processingRequest.hasProcessing) {
		return {
			error: undefined,
			data: {
				url: resolveDeliveryUrl({
					context,
					file,
					url: baseUrl,
				}),
			},
		};
	}

	const transformation = {
		format: processingRequest.format,
		quality: processingRequest.quality,
		width: processingRequest.width,
		height: processingRequest.height,
		fit: processingRequest.fit,
		rotate: processingRequest.rotate,
		focalPoint: file.focalPoint ?? undefined,
	};

	return {
		error: undefined,
		data: {
			url:
				resolveDeliveryUrl({
					context,
					file,
					url: baseUrl,
					preset: processingRequest.preset,
					transformation,
					query: processingRequest.publicQuery,
				}) ??
				resolveDeliveryUrl({
					context,
					file,
					url: baseUrl,
				}),
		},
	};
};

export default resolveUrl;
