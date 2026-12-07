import type z from "zod";
import type {
	ServiceContext,
	ServiceResponse,
} from "../../../../utils/services/types.js";
import validateSchema from "../../../standard-schema/validate-schema.js";
import { runToolkitService } from "../../utils.js";
import type { ToolkitAiUsage } from "../types.js";
import { inputSchema, outputSchema } from "./schema.js";

export type ToolkitAiGenerateTextInput = z.input<typeof inputSchema>;

export type ToolkitAiGenerateTextResult = {
	text: string;
	/** Model used for the generation. */
	model: string;
	usage: ToolkitAiUsage;
};

/** Generates text with Lucid AI from your own instructions and prompt. */
const generateText = (
	context: ServiceContext,
	input: ToolkitAiGenerateTextInput,
): ServiceResponse<ToolkitAiGenerateTextResult> =>
	runToolkitService({
		schema: inputSchema,
		input,
		handler: async ({ actor, ...data }) => {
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
				output: { type: "text" },
				parse: (output) => validateSchema(outputSchema, output),
			});
			if (generated.error) return generated;

			return {
				error: undefined,
				data: { ...generated.data.output, usage: generated.data.usage },
			};
		},
		name: {
			key: "core.toolkit.ai.generate.text.error.name",
			defaultMessage: "AI Toolkit Error",
		},
		message: {
			key: "core.toolkit.ai.generate.text.error.message",
			defaultMessage: "Lucid toolkit could not generate the text.",
		},
	});

export default generateText;
