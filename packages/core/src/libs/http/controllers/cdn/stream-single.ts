import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/cdn.js";
import { cdnServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import { copy } from "../../../i18n/index.js";
import cacheKeys from "../../../kv/cache-keys.js";
import rateLimiter from "../../middleware/rate-limiter.js";
import validate from "../../middleware/validate.js";
import openAPI from "../../openapi/index.js";
import applySharedCache from "../../utils/apply-shared-cache.js";
import authorizeMediaStream from "../../utils/authorize-media-stream.js";
import createServiceContext from "../../utils/create-service-context.js";
import {
	applyRangeHeaders,
	applyStreamingHeaders,
	parseRangeHeader,
	streamBody,
} from "../../utils/streaming.js";

const factory = createFactory();

/** Streams media by key. */
const streamSingleController = factory.createHandlers(
	openAPI.describeRoute(() => ({
		description:
			"Streams a piece of media based on its uid, which stays the same when its file is replaced. If its an image, you can resize and format it on request. These will count towards the processed image usage that is unique to each image. This limit is configurable on a per project bases. Once it has been hit, instead of returning the processed image, it will return the original image. This is to prevent abuse of the endpoint.",
		tags: ["cdn"],
		summary: "Stream Media",
		parameters: openAPI.parameters({
			params: controllerSchemas.streamSingle.params,
			query: controllerSchemas.streamSingle.query.string,
		}),
		responses: {
			200: {
				description: "Successfully streamed media content",
				content: {
					"*/*": {
						schema: {
							type: "string",
							format: "binary",
						},
					},
				},
				headers: {
					"Content-Type": {
						schema: {
							type: "string",
						},
					},
					"Content-Length": {
						schema: {
							type: "integer",
						},
					},
					"Content-Disposition": {
						schema: {
							type: "string",
						},
					},
					"Cache-Control": {
						schema: {
							type: "string",
						},
					},
					"Accept-Ranges": {
						schema: {
							type: "string",
						},
					},
				},
			},
			206: {
				description: "Partial content - range request response",
				content: {
					"*/*": {
						schema: {
							type: "string",
							format: "binary",
						},
					},
				},
				headers: {
					"Content-Type": {
						schema: {
							type: "string",
						},
					},
					"Content-Length": {
						schema: {
							type: "integer",
						},
					},
					"Content-Range": {
						schema: {
							type: "string",
						},
					},
					"Accept-Ranges": {
						schema: {
							type: "string",
						},
					},
				},
			},
			404: {
				description: "Media not found - returns an error image",
				content: {
					"image/*": {
						schema: {
							type: "string",
							format: "binary",
						},
					},
				},
			},
			416: {
				...openAPI.errorResponse(),
				description: "Range Not Satisfiable",
			},
			default: openAPI.errorResponse(),
		},
	})),
	rateLimiter({
		mode: "ip",
		scope: constants.rateLimit.scopes.stream.scopeKey,
		limit: constants.rateLimit.scopes.stream.limit,
		windowMs: 60_000,
	}),
	validate("param", controllerSchemas.streamSingle.params),
	validate("query", controllerSchemas.streamSingle.query.string),
	async (c) => {
		const params = c.req.valid("param");
		const query = c.req.valid("query");

		//* the path is the media's uid, then a file name that is only there to be read
		const uid = params.path.split("/")[0] ?? "";
		const media = await authorizeMediaStream(c, uid);

		const context = createServiceContext(c);

		const range = parseRangeHeader(c.req.header("range"));
		const ifNoneMatch = c.req.header("if-none-match");
		//* private media, and the bin, may be cached only by the browser
		const cacheControl =
			media?.public && !media.inBin
				? constants.media.publicCacheControl
				: "private, max-age=0, must-revalidate";

		//* Vary by Accept when it selects the image format.
		if (context.config.media.images.allowFormatQuery && !query.format) {
			c.header("Vary", "Accept", { append: true });
		}

		const streaming = media
			? serviceWrapper(cdnServices.streamMedia, {
					transaction: false,
				})(context, {
					key: media.key,
					mimeType: media.mimeType,
					focalPoint: media.focalPoint,
					query: query,
					accept: c.req.header("accept"),
					ifNoneMatch: !range ? ifNoneMatch : undefined,
					range,
				})
			: undefined;
		//* requests for a variant being made wait on this one, so it finishes even if its client leaves
		if (streaming) c.get("ctx")?.waitUntil(streaming);

		//* nothing to see goes through the same fallback as a missing file
		const response = streaming
			? await streaming
			: ({
					error: {
						type: "basic",
						status: 404,
						name: copy("server:core.media.not.found.name"),
						message: copy("server:core.media.not.found.message"),
					},
					data: undefined,
				} as const);

		if (response.error) {
			const streamFallbackMedia = await serviceWrapper(
				cdnServices.streamFallbackMedia,
				{
					transaction: false,
				},
			)(context, {
				fallback: query?.fallback ? Boolean(query?.fallback) : undefined,
				secFetchDest: c.req.header("sec-fetch-dest"),
				error: response.error,
			});
			if (streamFallbackMedia.error)
				throw new LucidError(streamFallbackMedia.error);

			return c.redirect(streamFallbackMedia.data.redirectUrl, 302);
		}

		const etag = response.data.etag ?? undefined;

		if (response.data.notModified) {
			applyRangeHeaders(c, { cacheControl });
			applyStreamingHeaders(c, {
				key: response.data.key,
				contentType: response.data.contentType,
				etag,
			});
			c.status(304);
			return c.body(null);
		}

		applyRangeHeaders(c, {
			isPartial: response.data.isPartialContent,
			range: response.data.range,
			totalSize: response.data.totalSize,
			cacheControl,
		});
		applyStreamingHeaders(c, {
			key: response.data.key,
			contentLength: response.data.contentLength,
			contentType: response.data.contentType,
			etag,
		});
		//* Cache whole public files only. Skip originals sent as a fallback for variants.
		if (
			media?.public &&
			!media.inBin &&
			!response.data.isPartialContent &&
			!response.data.servedOriginal
		) {
			applySharedCache(c, {
				ttlSeconds: constants.media.sharedCacheTtlSeconds,
				tags: [cacheKeys.http.tags.contentMedia],
			});
		}

		return streamBody(c, response.data.body);
	},
);

export default streamSingleController;
