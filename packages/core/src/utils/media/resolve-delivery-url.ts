import type {
	MediaDeliveryFile,
	MediaTransformationOptions,
	ResolvedMediaDelivery,
} from "../../libs/media-delivery/types.js";
import createMediaUrl from "./create-media-url.js";

type ResolveDeliveryUrlProps = {
	delivery: ResolvedMediaDelivery;
	file: MediaDeliveryFile;
	host: string;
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
	// Private files always stay behind Lucid authentication. Local delivery
	// adapters can still transform them through the Lucid CDN route.
	if (!props.file.public) {
		return props.transformation && !props.delivery.processImage
			? null
			: createMediaUrl({
					uid: props.file.uid,
					host: props.host,
					fileName: props.file.fileName,
					extension: props.transformation?.format ?? props.file.extension,
					query:
						props.query ??
						(props.preset ? { preset: props.preset } : undefined),
				});
	}

	const resolution = props.delivery.resolveFile({
		host: props.host,
		file: props.file,
		preset: props.preset,
		transformation: props.transformation,
	});
	//* public files Lucid serves go through the CDN in front of it, when there is one
	const publicHost = props.delivery.publicHost ?? props.host;

	if (resolution.type === "external") return resolution.url;
	if (resolution.type === "unsupported") {
		return props.transformation
			? null
			: createMediaUrl({
					uid: props.file.uid,
					host: publicHost,
					fileName: props.file.fileName,
					extension: props.file.extension,
					query:
						props.query ??
						(props.preset ? { preset: props.preset } : undefined),
				});
	}
	if (props.transformation && !props.delivery.processImage) return null;

	return createMediaUrl({
		uid: props.file.uid,
		host: publicHost,
		fileName: props.file.fileName,
		extension: props.transformation?.format ?? props.file.extension,
		query: props.query ?? (props.preset ? { preset: props.preset } : undefined),
	});
}

export default resolveDeliveryUrl;
