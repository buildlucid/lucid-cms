import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when other tools and instructions reference the tool key. */
export const subagentStartToolKey =
	"lucid_subagents_start" satisfies AgentLucidToolKey;
