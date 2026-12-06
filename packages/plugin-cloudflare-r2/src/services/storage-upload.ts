import { copy } from "@lucidcms/core";
import type { ServiceFn } from "@lucidcms/core/types";
import { DEFAULT_MAX_UPLOAD_SIZE, STORAGE_UPLOAD_PATH } from "../constants.js";
import type { PluginOptions } from "../types.js";
import { validateSignedMediaUrl } from "../utils/signed-media-url.js";
import { putObject } from "./upload-single.js";

const storageUpload =
	(
		pluginOptions: PluginOptions,
	): ServiceFn<
		[
			{
				key: string;
				token: string;
				timestamp: string;
				extension?: string;
				/** The size the upload session signed, which the body may not exceed. */
				size: number;
				contentType?: string;
				contentLength?: number;
				body: ReadableStream<Uint8Array> | null;
			},
		],
		undefined
	> =>
	async (context, data) => {
		if (
			!validateSignedMediaUrl({
				path: STORAGE_UPLOAD_PATH,
				key: data.key,
				token: data.token,
				timestamp: data.timestamp,
				signingKey: context.config.secrets.signing,
				query: {
					extension: data.extension,
					size: data.size,
				},
			})
		) {
			return {
				error: {
					type: "basic",
					status: 403,
					message: copy(
						"server:plugin.cloudflare.r2.signed.urls.invalid.or.expired",
					),
				},
				data: undefined,
			};
		}

		if (!data.body) {
			return {
				error: {
					type: "basic",
					status: 400,
					message: copy("server:plugin.cloudflare.r2.upload.body.missing"),
				},
				data: undefined,
			};
		}

		//* the session checked this size against the upload limit for the file's type
		const maxUploadSize = Math.min(data.size, DEFAULT_MAX_UPLOAD_SIZE);

		if (
			data.contentLength === undefined ||
			!Number.isFinite(data.contentLength) ||
			data.contentLength < 0
		) {
			return {
				error: {
					type: "basic" as const,
					status: 411,
					message: copy(
						"server:plugin.cloudflare.r2.upload.headers.content.length.missing",
					),
				},
				data: undefined,
			};
		}

		if (data.contentLength > maxUploadSize) {
			return {
				error: {
					type: "basic" as const,
					status: 413,
					message: copy("server:plugin.cloudflare.r2.upload.file.too.large", {
						data: {
							size: String(maxUploadSize),
						},
					}),
				},
				data: undefined,
			};
		}

		// putObject enforces contentLength with a FixedLengthStream.
		try {
			await putObject(pluginOptions, context, {
				key: data.key,
				body: data.body,
				mimeType: data.contentType ?? "application/octet-stream",
				extension: data.extension ?? "",
				size: data.contentLength,
				type: "unknown",
			});
		} catch (error) {
			return {
				error: {
					type: "plugin",
					message:
						error instanceof Error
							? copy.literal(error.message)
							: copy("server:plugin.cloudflare.r2.errors.unknown"),
				},
				data: undefined,
			};
		}

		return {
			error: undefined,
			data: undefined,
		};
	};

export default storageUpload;
