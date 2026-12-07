import type {
	ServiceContext,
	ServiceResponse,
} from "../../../utils/services/types.js";
import type { StandardSchemaWithJson } from "../../standard-schema/types.js";
import generateObject, {
	type ToolkitAiGenerateObjectInput,
	type ToolkitAiGenerateObjectResult,
} from "./generate-object/index.js";
import generateText, {
	type ToolkitAiGenerateTextInput,
	type ToolkitAiGenerateTextResult,
} from "./generate-text/index.js";
import getAvailability, {
	type ToolkitAiGetAvailabilityResult,
} from "./get-availability/index.js";
import getModels, {
	type ToolkitAiModelCatalogs,
	type ToolkitAiModelType,
} from "./get-models/index.js";

export type * from "./types.js";

/** Lucid AI for plugins and your own code, run on the connected Lucid AI account and billed to its organization. */
export type ToolkitAi = {
	/**
	 * Generates text from your instructions and prompt. Needs `ai.customGeneration` on, which it is
	 * by default.
	 *
	 * @example
	 * ```ts
	 * const res = await toolkit.ai.generateText({
	 *   actor: { type: "system" },
	 *   source: "seo",
	 *   instructions: "You write meta descriptions for web pages.",
	 *   prompt: pageText,
	 * });
	 * ```
	 */
	generateText: (
		input: ToolkitAiGenerateTextInput,
	) => ServiceResponse<ToolkitAiGenerateTextResult>;
	/**
	 * Generates a value that matches a schema, typed from it. Takes any Standard Schema with
	 * Standard JSON Schema support, such as one from Zod or ArkType. Needs `ai.customGeneration`
	 * on, which it is by default.
	 *
	 * @example
	 * ```ts
	 * const res = await toolkit.ai.generateObject({
	 *   actor: { type: "system" },
	 *   source: "seo",
	 *   prompt: pageText,
	 *   schema: z.object({ title: z.string().max(60) }),
	 * });
	 * ```
	 */
	generateObject: <Schema extends StandardSchemaWithJson>(
		input: ToolkitAiGenerateObjectInput<Schema>,
	) => ServiceResponse<ToolkitAiGenerateObjectResult<Schema>>;
	/** Lists the text, image or audio models the organization allows, in its order, with its default. */
	getModels: <Type extends ToolkitAiModelType>(input: {
		type: Type;
	}) => ServiceResponse<ToolkitAiModelCatalogs[Type]>;
	/** Reports which AI features can be used and what stops the rest, without calling Lucid. */
	getAvailability: () => ServiceResponse<ToolkitAiGetAvailabilityResult>;
};

export const createAiToolkit = (context: ServiceContext): ToolkitAi => ({
	generateText: (input) => generateText(context, input),
	generateObject: (input) => generateObject(context, input),
	getModels: (input) => getModels(context, input),
	getAvailability: () => getAvailability(context),
});

export default createAiToolkit;
