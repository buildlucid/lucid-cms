import { toWebReadable } from "../../../libs/media-storage/normalize-body.js";
import readBoundedBody from "../../../libs/media-storage/read-bounded-body.js";
import { MediaRepository } from "../../../libs/repositories/index.js";
import type { MediaHdr } from "../../../types/response.js";
import runHandler from "../../../utils/services/run-handler.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import checkHasMediaStorage from "../checks/check-has-media-storage.js";

const MAX_BYTES = 1024 * 1024;
const MAX_DIMENSION = 1024;
const QUALITIES = [75, 50, 30] as const;

/** A stored image, including a video's poster. */
export type InlineImageSource = {
	key: string;
	meta: {
		mimeType: string;
		fileSize: number;
		width: number | null;
		height: number | null;
		hdr: MediaHdr | null;
	};
};

const originalFits = (source: InlineImageSource): boolean =>
	source.meta.fileSize <= MAX_BYTES &&
	source.meta.width !== null &&
	source.meta.height !== null &&
	source.meta.width <= MAX_DIMENSION &&
	source.meta.height <= MAX_DIMENSION;

/**
 * Reads an image sized for inline use. Converts to WebP when supported or uses the original if it
 * fits.
 */
const readInlineImage: ServiceFn<
	[{ source: InlineImageSource; signal: AbortSignal }],
	| { type: "image"; buffer: Buffer; mimeType: string }
	| { type: "too-large" }
	| { type: "aborted" }
> = async (context, props) => {
	const { source, signal } = props;
	const Media = new MediaRepository(context.db);
	const stored = await Media.selectSingle({
		select: ["storage_adapter_key"],
		where: [{ key: "key", operator: "=", value: source.key }],
		validation: { enabled: true, defaultError: { status: 404 } },
	});
	if (stored.error) return stored;

	const storage = await checkHasMediaStorage(context, {
		adapterKey: stored.data.storage_adapter_key,
	});
	if (storage.error) return storage;

	const processor = context.mediaDelivery.processImage;
	if (processor) {
		for (const quality of QUALITIES) {
			if (signal.aborted)
				return { error: undefined, data: { type: "aborted" } };

			const streamed = await storage.data.stream(context, { key: source.key });
			if (streamed.error) return streamed;

			const body = streamed.data.body;
			const processed = await runHandler(() =>
				processor(context, {
					stream: toWebReadable(body),
					options: {
						width: MAX_DIMENSION,
						height: MAX_DIMENSION,
						fit: "inside",
						format: "webp",
						quality,
					},
					hdr: source.meta.hdr,
				}),
			);
			if (processed.error) return processed;
			if (!processed.data.processed) break;
			if (processed.data.buffer.byteLength <= MAX_BYTES) {
				return {
					error: undefined,
					data: {
						type: "image",
						buffer: Buffer.from(processed.data.buffer),
						mimeType: processed.data.mimeType,
					},
				};
			}
		}
	}

	if (!originalFits(source)) {
		return { error: undefined, data: { type: "too-large" } };
	}

	const streamed = await storage.data.stream(context, { key: source.key });
	if (streamed.error) return streamed;

	const body = await readBoundedBody(streamed.data.body, {
		maxBytes: MAX_BYTES,
		signal,
	});
	if (body.type !== "complete") {
		return { error: undefined, data: { type: body.type } };
	}

	return {
		error: undefined,
		data: {
			type: "image",
			buffer: body.bytes,
			mimeType: source.meta.mimeType,
		},
	};
};

export default readInlineImage;
