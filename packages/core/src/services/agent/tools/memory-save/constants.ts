import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when instructions reference the tool key. */
export const saveMemoryToolKey =
	"lucid_memories_save" satisfies AgentLucidToolKey;
