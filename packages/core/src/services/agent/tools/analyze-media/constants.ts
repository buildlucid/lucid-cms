import type { AgentLucidToolKey } from "@lucidcms/types";

/** Kept apart from the tool so URL checks can name it without an import cycle. */
export const analyzeMediaToolKey =
	"lucid_media_analyze" satisfies AgentLucidToolKey;
