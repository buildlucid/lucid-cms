import { copy, LucidError } from "@lucidcms/core";
import type { MediaDeliveryAdapterInstance } from "@lucidcms/core/types";
import mime from "mime";
import { MAX_SOURCE_PIXELS } from "../constants.js";
import rotateFocalPoint from "./rotate-focal-point.js";

/** Sharp-backed media delivery with on-demand image transformation. */
const sharpMediaDeliveryAdapter = (): MediaDeliveryAdapterInstance => ({
	type: "media-delivery-adapter",
	key: "sharp",
	resolveFile: () => ({ type: "lucid" }),
	processImage: async (_context, { stream, options }) => {
		try {
			// Defer sharp's native binding until needed.
			const { default: sharp } = await import("sharp");
			// Lucid stores the variants it makes, so libvips's cache of recent images rarely helps and
			// only holds memory.
			sharp.cache(false);

			const chunks: Buffer[] = [];
			for await (const chunk of stream) {
				chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
			}
			const input = Buffer.concat(chunks);
			const sharpOptions = { limitInputPixels: MAX_SOURCE_PIXELS };
			const metadata = await sharp(input, sharpOptions).metadata();
			const orientation = metadata.orientation ?? 1;
			const orientationSwapsDimensions = orientation >= 5 && orientation <= 8;

			const orientedWidth = orientationSwapsDimensions
				? metadata.height
				: metadata.width;
			const orientedHeight = orientationSwapsDimensions
				? metadata.width
				: metadata.height;

			const rotationSwapsDimensions =
				options.rotate === 90 || options.rotate === 270;

			const sourceWidth = rotationSwapsDimensions
				? orientedHeight
				: orientedWidth;
			const sourceHeight = rotationSwapsDimensions
				? orientedWidth
				: orientedHeight;

			const focalPoint = options.focalPoint
				? rotateFocalPoint(options.focalPoint, options.rotate)
				: undefined;

			const transform = sharp(input, sharpOptions).autoOrient();

			if (options.rotate) {
				transform.rotate(options.rotate);
			}

			if (options.format) {
				transform.toFormat(options.format, {
					quality: options.quality ? options.quality : 80,
				});
			}

			if (
				options.width &&
				options.height &&
				(options.fit ?? "cover") === "cover" &&
				focalPoint &&
				sourceWidth &&
				sourceHeight
			) {
				const targetRatio = options.width / options.height;
				const sourceRatio = sourceWidth / sourceHeight;

				const cropWidth =
					sourceRatio > targetRatio
						? Math.max(1, Math.round(sourceHeight * targetRatio))
						: sourceWidth;

				const cropHeight =
					sourceRatio > targetRatio
						? sourceHeight
						: Math.max(1, Math.round(sourceWidth / targetRatio));

				const left = Math.max(
					0,
					Math.min(
						sourceWidth - cropWidth,
						Math.round(focalPoint.x * sourceWidth - cropWidth / 2),
					),
				);

				const top = Math.max(
					0,
					Math.min(
						sourceHeight - cropHeight,
						Math.round(focalPoint.y * sourceHeight - cropHeight / 2),
					),
				);

				transform
					.extract({ left, top, width: cropWidth, height: cropHeight })
					.resize({
						width: options.width,
						height: options.height,
						fit: "fill",
					});
			} else if (options.width || options.height) {
				transform.resize({
					width: options.width,
					height: options.height,
					fit: options.fit ?? "cover",
				});
			}

			const { data: outputBuffer, info } = await transform.toBuffer({
				resolveWithObject: true,
			});
			// Without a format Sharp keeps the original's. HEIF is written with its default AV1
			// compression, which is AVIF.
			const writtenFormat = info.format === "heif" ? "avif" : info.format;
			const mimeType =
				mime.getType(options.format ?? writtenFormat) || "image/jpeg";

			return {
				processed: true,
				buffer: outputBuffer,
				mimeType: mimeType,
				size: outputBuffer.length,
				extension: mime.getExtension(mimeType) || "jpg",
				shouldStore: true,
			};
		} catch (error) {
			if (error instanceof LucidError) throw error;
			throw new LucidError({
				type: "basic",
				message:
					error instanceof Error && error.message
						? copy.literal(error.message)
						: copy("server:plugin.sharp.media.image.process.failed"),
			});
		}
	},
});

export default sharpMediaDeliveryAdapter;
