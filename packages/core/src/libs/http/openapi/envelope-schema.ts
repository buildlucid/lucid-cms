import type { OpenAPIV3_1 } from "openapi-types";
import z from "zod";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import { paginationResponseSchema } from "./response-schemas.js";
import schema from "./schema.js";

/**
 * Documents the `{ data, refs?, pagination? }` success envelope. Zod parts are documented as one
 * object, so hono-openapi names their shared components in one pass. Parts from other libraries
 * can't join a Zod object, so they're documented one at a time and combined.
 */
const envelopeSchema = (parts: {
	data: StandardSchemaV1;
	refs?: StandardSchemaV1;
	paginated?: boolean;
}) => {
	const { data, refs, paginated } = parts;
	if (
		data instanceof z.core.$ZodType &&
		(refs === undefined || refs instanceof z.core.$ZodType)
	) {
		return schema(
			z.object({
				data,
				...(refs ? { refs: z.optional(refs) } : {}),
				...(paginated ? { pagination: paginationResponseSchema } : {}),
			}),
		);
	}

	const dataResolver = schema(data);
	const refsResolver = refs ? schema(refs) : undefined;
	const paginationResolver = paginated
		? schema(paginationResponseSchema)
		: undefined;

	return {
		//* Docs only read `toOpenAPISchema`. The other resolver fields fill the type describeRoute expects
		...dataResolver,
		toOpenAPISchema: async (
			...args: Parameters<typeof dataResolver.toOpenAPISchema>
		) => {
			const [resolvedData, resolvedRefs, resolvedPagination] =
				await Promise.all([
					dataResolver.toOpenAPISchema(...args),
					refsResolver?.toOpenAPISchema(...args),
					paginationResolver?.toOpenAPISchema(...args),
				]);
			const envelope: OpenAPIV3_1.SchemaObject = {
				type: "object",
				properties: {
					data: resolvedData.schema,
					...(resolvedRefs ? { refs: resolvedRefs.schema } : {}),
					...(resolvedPagination
						? { pagination: resolvedPagination.schema }
						: {}),
				},
				required: resolvedPagination ? ["data", "pagination"] : ["data"],
			};

			return {
				schema: envelope,
				components: {
					schemas: {
						...resolvedData.components?.schemas,
						...resolvedRefs?.components?.schemas,
						...resolvedPagination?.components?.schemas,
					},
				},
			};
		},
	};
};

export default envelopeSchema;
