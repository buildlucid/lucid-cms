import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when other tools and instructions reference the tool key. */
export const subagentWaitToolKey =
	"lucid_subagents_wait" satisfies AgentLucidToolKey;
