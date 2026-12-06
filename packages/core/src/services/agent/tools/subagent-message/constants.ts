import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when other tools and instructions reference the tool key. */
export const subagentMessageToolKey =
	"lucid_subagents_message" satisfies AgentLucidToolKey;
