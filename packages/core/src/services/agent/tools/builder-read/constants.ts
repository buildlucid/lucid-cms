import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when instructions reference the tool key. */
export const builderReadToolKey =
	"lucid_builder_read" satisfies AgentLucidToolKey;
