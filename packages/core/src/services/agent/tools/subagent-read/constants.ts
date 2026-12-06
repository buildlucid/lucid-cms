import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when other tools and instructions reference the tool key. */
export const subagentReadToolKey =
	"lucid_subagents_read" satisfies AgentLucidToolKey;
