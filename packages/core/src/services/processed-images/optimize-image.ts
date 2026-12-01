import type {
	MediaDeliveryProcessImageParams,
	MediaDeliveryProcessResult,
} from "../../libs/media-delivery/types.js";
import runHandler from "../../utils/services/run-handler.js";
import type { ServiceFn } from "../../utils/services/types.js";

const optimizeImage: ServiceFn<
	[MediaDeliveryProcessImageParams],
	MediaDeliveryProcessResult
> = async (context, data) => {
	if (!context.mediaDelivery.processImage) {
		return {
			error: undefined,
			data: { processed: false },
		};
	}

	const processImage = context.mediaDelivery.processImage.bind(
		context.mediaDelivery,
	);

	return runHandler(() => processImage(context, data));
};

export default optimizeImage;
