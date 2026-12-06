import { getCookie } from "hono/cookie";
import { createFactory } from "hono/factory";
import constants from "../../../../constants/constants.js";
import { controllerSchemas } from "../../../../schemas/share.js";
import { mediaShareLinkServices } from "../../../../services/index.js";
import { LucidError } from "../../../../utils/errors/index.js";
import serviceWrapper from "../../../../utils/services/service-wrapper.js";
import createAuthCookieName from "../../../../utils/share-link/auth-cookie.js";
import { copy } from "../../../i18n/index.js";
import rateLimiter from "../../middleware/rate-limiter.js";
import validate from "../../middleware/validate.js";
import openApi from "../../openapi/index.js";
import createServiceContext from "../../utils/create-service-context.js";
import {
	applyRangeHeaders,
	applyStreamingHeaders,
	parseRangeHeader,
	streamBody,
} from "../../utils/streaming.js";

const factory = createFactory();

/**
 * Stream shared media content by token for previewable media types.
 */
const streamMediaController = factory.createHandlers(
	openApi.describeRoute(() => ({
		description: "Streams shared media content by token.",
		tags: ["share"],
		summary: "Stream Shared Media",
		parameters: openApi.parameters({
			params: controllerSchemas.streamShareMedia.params,
		}),
	})),
	rateLimiter({
		mode: "ip",
		scope: constants.rateLimit.scopes.stream.scopeKey,
		limit: constants.rateLimit.scopes.stream.limit,
		windowMs: 60_000,
	}),
	validate("param", controllerSchemas.streamShareMedia.params),
	validate("query", controllerSchemas.streamShareMedia.query.string),
	async (c) => {
		const { token } = c.req.valid("param");
		const query = c.req.valid("query");
		const context = createServiceContext(c);
		const range = parseRangeHeader(c.req.header("range"));

		const cookieName = createAuthCookieName(token);
		const sessionCookie = getCookie(c, cookieName);

		const authorizeRes = await serviceWrapper(
			mediaShareLinkServices.authorizeShare,
			{ transaction: false },
		)(context, {
			token,
			sessionCookie,
			enforcePasswordSession: true,
		});
		if (authorizeRes.error) throw new LucidError(authorizeRes.error);

		const shareAccessRes = await serviceWrapper(
			mediaShareLinkServices.getShareAccess,
			{ transaction: false },
		)(context, { token, sessionCookie });
		if (shareAccessRes.error) throw new LucidError(shareAccessRes.error);

		if (shareAccessRes.data.passwordRequired) {
			throw new LucidError({
				type: "authorization",
				status: 401,
				name: copy("server:core.share.stream.password.required.title"),
				message: copy("server:core.share.stream.password.required.message"),
			});
		}

		if (!shareAccessRes.data.media.previewable) {
			throw new LucidError({
				type: "basic",
				status: 415,
				name: copy("server:core.share.stream.unsupported.media.type.name"),
				message: copy(
					"server:core.share.stream.unsupported.media.type.message",
				),
			});
		}

		const file =
			query.poster === "true" && authorizeRes.data.poster
				? authorizeRes.data.poster
				: authorizeRes.data.media;

		const response = await serviceWrapper(mediaShareLinkServices.streamMedia, {
			transaction: false,
		})(context, { key: file.key, adapterKey: file.adapterKey, range });
		if (response.error) throw new LucidError(response.error);

		applyRangeHeaders(c, {
			isPartial: response.data.isPartialContent,
			range: response.data.range,
			totalSize: response.data.totalSize,
			//* Prevent shared caching of expiring or revocable links.
			cacheControl: "private, max-age=0, must-revalidate",
		});
		applyStreamingHeaders(c, {
			key: response.data.key,
			contentLength: response.data.contentLength,
			contentType: response.data.contentType,
			etag: response.data.etag ?? undefined,
		});

		return streamBody(c, response.data.body);
	},
);

export default streamMediaController;
