import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when other tools and instructions reference the tool key. */
export const subagentStopToolKey =
	"lucid_subagents_stop" satisfies AgentLucidToolKey;
