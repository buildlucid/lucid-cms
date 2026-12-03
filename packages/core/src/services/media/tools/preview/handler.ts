import ipaddr from "ipaddr.js";
import type z from "zod";
import { copy } from "../../../../libs/i18n/index.js";
import type { McpToolResult } from "../../../../libs/tools/types.js";
import type { Media } from "../../../../types/response.js";
import type { ServiceFn } from "../../../../utils/services/types.js";
import readInlineImage, {
	type InlineImageSource,
} from "../../helpers/read-inline-image.js";
import getToolMedia from "../helpers/get-tool-media.js";
import type { inputSchema, outputSchema } from "./schema.js";

type PreviewSource = InlineImageSource & {
	url: string;
	fileName: string | null;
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
	const imageRes = await readInlineImage(context, {
		source,
		signal: props.signal,
	});
	if (imageRes.error) return imageRes;
	if (imageRes.data.type === "too-large") {
		return {
			error: {
				type: "basic",
				status: 413,
				message: copy("server:core.tools.media.preview.too.large"),
			},
			data: undefined,
		};
	}
	if (imageRes.data.type === "aborted") {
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
