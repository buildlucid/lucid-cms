import dedent from "../../utils/helpers/dedent.js";
import type { DefineSkillOptions, SkillDefinition } from "./types.js";

/** Defines an Agent Skill for project code, plugins or Lucid itself. */
const defineSkill = <const Key extends string>(
	options: DefineSkillOptions<Key>,
): SkillDefinition<Key> => ({
	type: "skill-definition",
	key: options.key,
	description: options.description,
	instructions: dedent(options.instructions),
	scopes: options.scopes,
});

export default defineSkill;
