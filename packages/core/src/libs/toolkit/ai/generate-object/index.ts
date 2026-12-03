import z from "zod";
import type { ErrorCopy } from "../../../../types/errors.js";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import { copy } from "../../../i18n/index.js";
import parseWithoutRejectedNulls from "../../../tools/parse-without-rejected-nulls.js";
import { runToolkitService } from "../../utils.js";
import type { ToolkitAiUsage } from "../types.js";
import { inputSchema, outputSchema } from "./schema.js";
import toStrictSchema, { type StrictSchemaProblem } from "./strict-schema.js";

export type ToolkitAiGenerateObjectInput<Schema extends z.ZodType> = Omit<
	z.input<typeof inputSchema>,
	"schema"
> & {
	/** Zod schema used to validate the generated value. */
	schema: Schema;
};

export type ToolkitAiGenerateObjectResult<Schema extends z.ZodType> = {
	/** The generated value, parsed by your schema. */
	object: z.output<Schema>;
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

/** Generates data from a Zod schema and parses the reply with its validation, defaults and transforms. */
const generateObject = <Schema extends z.ZodType>(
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
				jsonSchema = z.toJSONSchema(schema, { io: "input" });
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
					const reply = outputSchema.safeParse(output);
					if (!reply.success) return reply;

					//* Schema transforms can throw while validating the reply.
					const object = await parseWithoutRejectedNulls(
						schema,
						reply.data.object,
					).catch((error: unknown) => ({
						success: false as const,
						error: new z.ZodError([
							{
								code: "custom",
								path: [],
								message: error instanceof Error ? error.message : String(error),
								input: reply.data.object,
							},
						]),
					}));
					return object.success
						? {
								success: true,
								data: { model: reply.data.model, object: object.data },
							}
						: object;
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
