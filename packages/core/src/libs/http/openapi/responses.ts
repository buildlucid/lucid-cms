import type { DescribeRouteOptions } from "hono-openapi";
import z, { type ZodType } from "zod";
import { translate } from "../../i18n/index.js";
import {
	errorResponseSchema,
	paginationResponseSchema,
} from "./response-schemas.js";
import schema from "./schema.js";

/** Lucid's standard error response, for routes that describe their own responses. */
export const errorResponse = () => ({
	description: translate("server:core.openapi.response.default"),
	content: {
		"application/json": {
			schema: schema(errorResponseSchema),
		},
	},
});

/**
 * Describes success envelopes, default Lucid errors and optional streaming responses.
 * @remarks Streaming endpoints may also define a JSON response.
 */
const responses = (config?: {
	/** Zod schema for the response's `data`. Omitting it on a non-streaming endpoint describes a 204 response. */
	dataSchema?: ZodType;
	/** Success status, defaulting to 200, with 201 for creation and 202 for accepted asynchronous work. */
	status?: 200 | 201 | 202;
	/** Describes a 200 text/event-stream response of JSON encoded events. */
	stream?: true;
	/** Zod schema for the sibling refs registry, described as optional as not every response includes it. */
	refsSchema?: ZodType;
	/** Include the pagination of a list. */
	paginated?: boolean;
}) => {
	const response: NonNullable<DescribeRouteOptions["responses"]> = {};

	if (config?.stream) {
		response[200] = {
			description: translate("server:core.openapi.response.stream"),
			content: {
				"text/event-stream": {
					schema: { type: "string" },
				},
			},
		};
	}

	if (config?.dataSchema) {
		response[config.status ?? 200] = {
			description: translate("server:core.openapi.response.200"),
			content: {
				"application/json": {
					schema: schema(
						z.object({
							data: config.dataSchema,
							...(config.refsSchema
								? { refs: config.refsSchema.optional() }
								: {}),
							...(config.paginated
								? { pagination: paginationResponseSchema }
								: {}),
						}),
					),
				},
			},
		};
	} else if (!config?.stream) {
		response[204] = {
			description: translate("server:core.openapi.response.204"),
		};
	}

	response.default = errorResponse();

	return response;
};

export default responses;
