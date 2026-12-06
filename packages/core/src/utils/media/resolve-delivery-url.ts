import type {
	MediaDeliveryFile,
	MediaTransformationOptions,
} from "../../libs/media-delivery/types.js";
import type { ServiceContext } from "../services/types.js";
import createMediaUrl from "./create-media-url.js";

type ResolveDeliveryUrlProps = {
	/** Resolves the URL through `context.mediaDelivery`. */
	context: ServiceContext;
	file: MediaDeliveryFile;
	/** Lucid's base URL, used for private files and when no CDN sits in front of Lucid. */
	url: string;
	preset?: string;
	query?: Record<string, string | undefined>;
};

/** Resolves original files to a URL. Transformations return null when unsupported. */
function resolveDeliveryUrl(
	props: ResolveDeliveryUrlProps & { transformation?: undefined },
): string;
function resolveDeliveryUrl(
	props: ResolveDeliveryUrlProps & {
		transformation: MediaTransformationOptions;
	},
): string | null;
function resolveDeliveryUrl(
	props: ResolveDeliveryUrlProps & {
		transformation?: MediaTransformationOptions;
	},
): string | null {
	const delivery = props.context.mediaDelivery;
	// Private files always stay behind Lucid authentication. Local delivery
	// adapters can still transform them through the Lucid CDN route.
	if (!props.file.public) {
		return props.transformation && !delivery.processImage
			? null
			: createMediaUrl({
					uid: props.file.uid,
					url: props.url,
					fileName: props.file.fileName,
					extension: props.transformation?.format ?? props.file.extension,
					query:
						props.query ??
						(props.preset ? { preset: props.preset } : undefined),
				});
	}

	const resolution = delivery.resolveFile(props.context, {
		url: props.url,
		file: props.file,
		preset: props.preset,
		transformation: props.transformation,
	});
	//* public files Lucid serves go through the CDN in front of it, when there is one
	const publicUrl = delivery.publicUrl ?? props.url;

	if (resolution.type === "external") return resolution.url;
	if (resolution.type === "unsupported") {
		return props.transformation
			? null
			: createMediaUrl({
					uid: props.file.uid,
					url: publicUrl,
					fileName: props.file.fileName,
					extension: props.file.extension,
					query:
						props.query ??
						(props.preset ? { preset: props.preset } : undefined),
				});
	}
	if (props.transformation && !delivery.processImage) return null;

	return createMediaUrl({
		uid: props.file.uid,
		url: publicUrl,
		fileName: props.file.fileName,
		extension: props.transformation?.format ?? props.file.extension,
		query: props.query ?? (props.preset ? { preset: props.preset } : undefined),
	});
}

export default resolveDeliveryUrl;
