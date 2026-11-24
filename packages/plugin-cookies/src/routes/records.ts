import {
	copy,
	defineContentApiRoute,
	LucidError,
	middleware,
} from "@lucidcms/core";
import { bodyLimit } from "hono/body-limit";
import { RECORDS_PATH } from "../constants.js";
import { decisionInputSchema, MAX_RECORD_BYTES } from "../schema/records.js";
import type { RecordingOptions } from "../services/parse-plugin-options.js";
import recordDecision from "../services/records/record-decision.js";

/** The public route browsers post committed decisions to. */
const recordsRoute = ({ rateLimit }: RecordingOptions) => {
	const rateLimiter =
		rateLimit === false
			? []
			: [
					middleware.rateLimiter({
						mode: "ip",
						scope: "cookies-record",
						...rateLimit,
					}),
				];

	return defineContentApiRoute({
		method: "post",
		path: RECORDS_PATH,
		access: { type: "public" },
		schema: { body: decisionInputSchema },
		middleware: [
			...rateLimiter,
			bodyLimit({
				maxSize: MAX_RECORD_BYTES,
				onError: () => {
					throw new LucidError({
						type: "basic",
						status: 413,
						message: copy("server:plugin.cookies.record.too-large"),
					});
				},
			}),
		],
		openAPI: { summary: "Record a cookie decision", tags: ["cookies-plugin"] },
		handler: async ({ context, hono, input }) => {
			const recorded = await recordDecision(context, input.body);
			if (recorded.error) throw new LucidError(recorded.error);

			return hono.body(null, 204);
		},
	});
};

export default recordsRoute;
