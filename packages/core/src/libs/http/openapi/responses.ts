import type { DescribeRouteOptions } from "hono-openapi";
import { translate } from "../../i18n/index.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import envelopeSchema from "./envelope-schema.js";
import { errorResponseSchema } from "./response-schemas.js";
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
	/** Schema for the response's `data`. Omitting it on a non-streaming endpoint describes a 204 response. */
	dataSchema?: StandardSchemaV1;
	/** Success status, defaulting to 200, with 201 for creation and 202 for accepted asynchronous work. */
	status?: 200 | 201 | 202;
	/** Describes a 200 text/event-stream response of JSON encoded events. */
	stream?: true;
	/** Schema for the sibling refs registry, described as optional as not every response includes it. */
	refsSchema?: StandardSchemaV1;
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
					schema: envelopeSchema({
						data: config.dataSchema,
						refs: config.refsSchema,
						paginated: config.paginated,
					}),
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
