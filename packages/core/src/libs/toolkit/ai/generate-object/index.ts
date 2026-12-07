import type z from "zod";
import type { ErrorCopy } from "../../../../types/errors.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import toJsonSchema from "../../../standard-schema/to-json-schema.js";
import type {
	StandardSchemaV1,
	StandardSchemaWithJson,
} from "../../../standard-schema/types.js";
import validateSchema from "../../../standard-schema/validate-schema.js";
import parseWithoutRejectedNulls from "../../../tools/parse-without-rejected-nulls.js";
import { runToolkitService } from "../../utils.js";
import type { ToolkitAiUsage } from "../types.js";
import { inputSchema, outputSchema } from "./schema.js";
import toStrictSchema, { type StrictSchemaProblem } from "./strict-schema.js";

export type ToolkitAiGenerateObjectInput<
	Schema extends StandardSchemaWithJson,
> = Omit<z.input<typeof inputSchema>, "schema"> & {
	/** Standard Schema that supports JSON Schema export for the generated value. */
	schema: Schema;
};

export type ToolkitAiGenerateObjectResult<
	Schema extends StandardSchemaWithJson,
> = {
	/** The generated value, parsed by your schema. */
	object: StandardSchemaV1.InferOutput<Schema>;
	/** Model used for the generation. */
	model: string;
	usage: ToolkitAiUsage;
};

const schemaProblems = {
	records: copy("server:core.ai.custom.schema.records"),
	intersections: copy("server:core.ai.custom.schema.intersections"),
	tuples: copy("server:core.ai.custom.schema.tuples"),
	recursion: copy("server:core.ai.custom.schema.recursion"),
	length: copy("server:core.ai.custom.schema.length"),
} satisfies Record<StrictSchemaProblem, ErrorCopy>;

/** Generates a value and parses the reply with the supplied schema. */
const generateObject = <Schema extends StandardSchemaWithJson>(
	context: ServiceContext,
	input: ToolkitAiGenerateObjectInput<Schema>,
): ServiceResponse<ToolkitAiGenerateObjectResult<Schema>> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async ({
			actor,
			schema: _schema,
			...data
		}): ServiceResponse<ToolkitAiGenerateObjectResult<Schema>> => {
			//* Use the original schema to retain its inferred output type.
			const { schema } = input;

			let jsonSchema: Record<string, unknown>;
			try {
				jsonSchema = toJsonSchema(schema, "input");
			} catch {
				return {
					error: {
						type: "basic",
						status: 400,
						message: copy("server:core.ai.custom.schema.unrepresentable"),
					},
					data: undefined,
				};
			}
			const strict = toStrictSchema(jsonSchema);
			if (strict.problem) {
				return {
					error: {
						type: "basic",
						status: 400,
						message: schemaProblems[strict.problem],
					},
					data: undefined,
				};
			}

			const [{ default: customGenerate }, { default: resolveActorUser }] =
				await Promise.all([
					import("../../../../services/ai/features/custom-generate.js"),
					import("../../../../services/users/helpers/resolve-actor-user.js"),
				]);

			const userRes = await resolveActorUser(context, { actor });
			if (userRes.error) return userRes;

			const generated = await customGenerate(context, {
				...data,
				userId: userRes.data.id,
				output: { type: "object", schema: strict.schema },
				parse: async (output) => {
					const reply = await validateSchema(outputSchema, output);
					if (reply.issues) return reply;

					//* Schema transforms can throw while validating the reply.
					const object = await parseWithoutRejectedNulls(
						schema,
						reply.value.object,
					).catch((error: unknown) => ({
						issues: [
							{
								message: error instanceof Error ? error.message : String(error),
							},
						],
					}));
					return object.issues
						? object
						: { value: { model: reply.value.model, object: object.value } };
				},
			});
			if (generated.error) return generated;

			return {
				error: undefined,
				data: { ...generated.data.output, usage: generated.data.usage },
			};
		},
		name: {
			key: "core.toolkit.ai.generate.object.error.name",
			defaultMessage: "AI Toolkit Error",
		},
		message: {
			key: "core.toolkit.ai.generate.object.error.message",
			defaultMessage: "Lucid toolkit could not generate the value.",
		},
	});

export default generateObject;
