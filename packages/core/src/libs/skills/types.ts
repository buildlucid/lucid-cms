import type { ExternalScope } from "../permission/external-scopes.js";

export type DefineSkillOptions<Key extends string> = {
	/** Stable, unique skill key using lowercase letters, numbers and single hyphens, starting with a letter. MCP clients see it as the skill's name. */
	key: Key;
	/** What the skill does and when to use it. Clients show this before loading the instructions. */
	description: string;
	/** Markdown instructions. Common indentation is removed, so template literals can be indented. */
	instructions: string;
	/** Scopes the caller must hold to see the skill. Pass `[]` to allow any authenticated caller. */
	scopes: readonly ExternalScope[];
};

/** A skill definition created with `defineSkill`. Register it with `mcp.skills` or an agent's `skills`. */
export type SkillDefinition<Key extends string = string> = {
	readonly type: "skill-definition";
	readonly key: Key;
	readonly description: string;
	readonly instructions: string;
	readonly scopes: readonly ExternalScope[];
};
