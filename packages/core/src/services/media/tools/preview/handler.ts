import ipaddr from "ipaddr.js";
import type z from "zod";
import { copy } from "../../../../libs/i18n/index.js";
import { toNodeReadable } from "../../../../libs/media-storage/normalize-body.js";
import readBoundedBody from "../../../../libs/media-storage/read-bounded-body.js";
import { MediaRepository } from "../../../../libs/repositories/index.js";
import type { McpToolResult } from "../../../../libs/tools/types.js";
import type { Media, MediaHdr } from "../../../../types/response.js";
import runHandler from "../../../../utils/services/run-handler.js";
import type {
	ServiceContext,
	ServiceFn,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import checkHasMediaStorage from "../../checks/check-has-media-storage.js";
import getToolMedia from "../helpers/get-tool-media.js";
import type { inputSchema, outputSchema } from "./schema.js";

const MAX_PREVIEW_BYTES = 1024 * 1024;
const MAX_PREVIEW_DIMENSION = 1024;
const PREVIEW_QUALITIES = [75, 50, 30] as const;

type PreviewSource = {
	key: string;
	url: string;
	fileName: string | null;
	meta: {
		mimeType: string;
		fileSize: number;
		width: number | null;
		height: number | null;
		hdr: MediaHdr | null;
	};
};

const previewSource = (media: Media): PreviewSource | null => {
	if (media.type === "image") return media;
	if (media.type === "video") return media.poster;
	return null;
};

/** Rejects local or non-HTTP delivery URLs before returning remote preview links. */
const isPublicDeliveryUrl = (value: string): boolean => {
	if (!URL.canParse(value)) return false;
	const url = new URL(value);
	if (url.protocol !== "http:" && url.protocol !== "https:") return false;
	if (url.username || url.password) return false;
	const hostname = url.hostname
		.replace(/^\[|\]$/g, "")
		.replace(/\.$/, "")
		.toLowerCase();
	if (
		hostname === "localhost" ||
		hostname === "localhost.localdomain" ||
		hostname.endsWith(".localhost") ||
		hostname.endsWith(".localdomain") ||
		hostname.endsWith(".local") ||
		hostname.endsWith(".internal")
	) {
		return false;
	}
	return (
		!ipaddr.isValid(hostname) || ipaddr.process(hostname).range() === "unicast"
	);
};

const originalFits = (source: PreviewSource): boolean =>
	source.meta.fileSize <= MAX_PREVIEW_BYTES &&
	source.meta.width !== null &&
	source.meta.height !== null &&
	source.meta.width <= MAX_PREVIEW_DIMENSION &&
	source.meta.height <= MAX_PREVIEW_DIMENSION;

/** Resolves preview bytes without writing processed images to storage. */
const inlineImage = async (args: {
	context: ServiceContext;
	source: PreviewSource;
	signal: AbortSignal;
}): ServiceResponse<{ buffer: Buffer; mimeType: string }> => {
	const Media = new MediaRepository(args.context.db);
	const stored = await Media.selectSingle({
		select: ["storage_adapter_key"],
		where: [{ key: "key", operator: "=", value: args.source.key }],
		validation: { enabled: true, defaultError: { status: 404 } },
	});
	if (stored.error) return stored;

	const storage = await checkHasMediaStorage(args.context, {
		adapterKey: stored.data.storage_adapter_key,
	});
	if (storage.error) return storage;

	const processor = args.context.mediaDelivery.processImage;
	if (processor) {
		for (const quality of PREVIEW_QUALITIES) {
			if (args.signal.aborted) {
				return {
					error: {
						type: "basic",
						status: 499,
						message: copy("server:core.tools.media.preview.cancelled"),
					},
					data: undefined,
				};
			}
			const streamed = await storage.data.stream(args.context, {
				key: args.source.key,
			});
			if (streamed.error) return streamed;

			const body = streamed.data.body;
			const processed = await runHandler(() =>
				processor(args.context, {
					stream: toNodeReadable(body),
					options: {
						width: MAX_PREVIEW_DIMENSION,
						height: MAX_PREVIEW_DIMENSION,
						fit: "inside",
						format: "webp",
						quality,
					},
					hdr: args.source.meta.hdr,
				}),
			);
			if (processed.error) return processed;
			if (!processed.data.processed) break;
			if (processed.data.buffer.byteLength <= MAX_PREVIEW_BYTES) {
				return {
					error: undefined,
					data: {
						buffer: processed.data.buffer,
						mimeType: processed.data.mimeType,
					},
				};
			}
		}
	}

	if (!originalFits(args.source)) {
		return {
			error: {
				type: "basic",
				status: 413,
				message: copy("server:core.tools.media.preview.too.large"),
			},
			data: undefined,
		};
	}
	const streamed = await storage.data.stream(args.context, {
		key: args.source.key,
	});
	if (streamed.error) return streamed;
	const body = await readBoundedBody(streamed.data.body, {
		maxBytes: MAX_PREVIEW_BYTES,
		signal: args.signal,
	});
	if (body.type === "too-large") {
		return {
			error: {
				type: "basic",
				status: 413,
				message: copy("server:core.tools.media.preview.too.large"),
			},
			data: undefined,
		};
	}
	if (body.type === "aborted") {
		return {
			error: {
				type: "basic",
				status: 499,
				message: copy("server:core.tools.media.preview.cancelled"),
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: { buffer: body.bytes, mimeType: args.source.meta.mimeType },
	};
};

/** Returns a public media link or a bounded inline image preview. */
const previewMedia: ServiceFn<
	[{ input: z.output<typeof inputSchema>; signal: AbortSignal }],
	McpToolResult<z.output<typeof outputSchema>>
> = async (context, props) => {
	const mediaRes = await getToolMedia(context, { id: props.input.mediaId });
	if (mediaRes.error) return mediaRes;
	if (mediaRes.data.status !== "ready") {
		return {
			error: {
				type: "basic",
				status: 409,
				message: copy("server:core.tools.media.preview.not.ready"),
			},
			data: undefined,
		};
	}

	const source = previewSource(mediaRes.data);
	const link = source?.url;
	const mimeType = source?.meta.mimeType;
	if (
		mediaRes.data.public &&
		link &&
		mimeType &&
		!props.input.inline &&
		isPublicDeliveryUrl(link)
	) {
		return {
			error: undefined,
			data: {
				output: {
					data: {
						kind: "link",
						id: props.input.mediaId,
						url: link,
						mimeType,
					},
				},
				content: [
					{
						type: "resource_link",
						uri: link,
						name: source?.fileName ?? `media-${props.input.mediaId}`,
						mimeType,
					},
				],
			},
		};
	}

	if (!source) {
		return {
			error: {
				type: "basic",
				status: 415,
				message: copy("server:core.tools.media.preview.unsupported"),
			},
			data: undefined,
		};
	}
	const imageRes = await inlineImage({
		context,
		source,
		signal: props.signal,
	});
	if (imageRes.error) return imageRes;

	return {
		error: undefined,
		data: {
			output: {
				data: {
					kind: "inline",
					id: props.input.mediaId,
					mimeType: imageRes.data.mimeType,
					byteLength: imageRes.data.buffer.byteLength,
				},
			},
			content: [
				{
					type: "image",
					data: imageRes.data.buffer.toString("base64"),
					mimeType: imageRes.data.mimeType,
				},
			],
		},
	};
};

export default previewMedia;
