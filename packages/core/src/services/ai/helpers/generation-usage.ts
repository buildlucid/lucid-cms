import type {
	AiGenerateUsage,
	AiUsageTokens,
} from "../../../types/response.js";

/** Generation credits and token totals. */
export type GenerationUsage = { credits: number; tokens: AiUsageTokens };

/** Totals the charged credits and tokens from Lucid's usage. */
const generationUsage = (usage: AiGenerateUsage): GenerationUsage => ({
	credits: Number(usage.cost.creditsCharged),
	tokens: {
		input: usage.tokens.input.total,
		output: usage.tokens.output.total,
		total: usage.tokens.total,
	},
});

export default generationUsage;
