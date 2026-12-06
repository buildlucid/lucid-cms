import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when other tools and instructions reference the tool key. */
export const subagentListToolKey =
	"lucid_subagents_list" satisfies AgentLucidToolKey;
