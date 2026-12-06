import type { AgentLucidToolKey } from "@lucidcms/types";
import { copy } from "../../../../libs/i18n/index.js";

/** Avoids import cycles when instructions reference the tool key. */
export const builderUpdateToolKey =
	"lucid_builder_update" satisfies AgentLucidToolKey;

export const builderUpdateLabel = copy(
	"admin:core.tools.lucid_builder_update.label",
);
