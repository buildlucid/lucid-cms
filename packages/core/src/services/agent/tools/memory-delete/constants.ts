import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when instructions reference the tool key. */
export const deleteMemoryToolKey =
	"lucid_memories_delete" satisfies AgentLucidToolKey;
