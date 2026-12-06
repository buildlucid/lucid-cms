import type { AgentLucidToolKey } from "@lucidcms/types";

/** Avoids import cycles when instructions reference the tool key. */
export const builderFocusToolKey =
	"lucid_builder_focus" satisfies AgentLucidToolKey;
