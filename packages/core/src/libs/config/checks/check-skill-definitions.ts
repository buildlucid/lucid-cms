import constants from "../../../constants/constants.js";
import type { ResolvedLucidConfig } from "../../../types/config.js";
import { getExternalCapability } from "../../permission/capabilities.js";
import { isSkillDefinition } from "../../skills/registry.js";
import type { SkillDefinition } from "../../skills/types.js";

/** Checks a skill's key, content and scopes. */
const checkSkill = (config: ResolvedLucidConfig, skill: SkillDefinition) => {
	// The shared key format, which also meets the Agent Skills naming rules MCP clients verify.
	if (skill.key.length > 64 || !constants.formats.key.pattern.test(skill.key)) {
		throw new Error(
			`Invalid skill key "${skill.key}". ${constants.formats.key.hint}`,
		);
	}
	if (!skill.description.trim() || skill.description.length > 1024) {
		throw new Error(
			`Skill "${skill.key}" needs a description of up to 1024 characters.`,
		);
	}
	if (!skill.instructions) {
		throw new Error(`Skill "${skill.key}" needs instructions.`);
	}

	for (const scope of skill.scopes) {
		if (!getExternalCapability(config, scope)) {
			throw new Error(`Skill "${skill.key}" uses unknown scope "${scope}".`);
		}
	}
};

/** Checks that a placement only holds skills, with unique keys. */
const checkPlacement = (label: string, skills: readonly unknown[]) => {
	const keys = new Set<string>();

	for (const skill of skills) {
		if (!isSkillDefinition(skill)) {
			throw new Error(`${label} skills must be created with defineSkill.`);
		}
		if (keys.has(skill.key)) {
			throw new Error(
				`${label} registers skill "${skill.key}" more than once.`,
			);
		}
		keys.add(skill.key);
	}
};

/** Checks MCP and agent skills at config time. A skill shared by several agents is checked once. */
const checkSkillDefinitions = (config: ResolvedLucidConfig) => {
	const checked = new Set<SkillDefinition>(config.mcp.skills);
	checkPlacement("MCP", config.mcp.skills);

	for (const agent of config.ai.agents) {
		checkPlacement(`Agent "${agent.key}"`, agent.skills);
		for (const skill of agent.skills) checked.add(skill);
	}

	for (const skill of checked) checkSkill(config, skill);
};

export default checkSkillDefinitions;
