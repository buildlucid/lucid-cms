import type { SkillDefinition } from "../../skills/types.js";
import runnerTools from "../runner-tools.js";

export const skillInstructions = (
	skills: readonly Pick<SkillDefinition, "key" | "description">[],
) =>
	skills.length
		? [
				"## Skills",
				`You should load relevant skills via ${runnerTools.skill.key}, either if the person explicitly asks, or based on the available skills and their descriptions, one matches the intent of the chat.`,
				"Available skills:",
				...skills.map((skill) => `- ${skill.key}: ${skill.description}`),
			].join("\n")
		: "";
