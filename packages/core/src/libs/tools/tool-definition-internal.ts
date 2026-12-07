import { normalizeCopy } from "../i18n/index.js";
import type { AdminCopyInput } from "../i18n/types.js";
import type { ToolSchema } from "./types.js";

/** Registered symbol recognizing tool definitions across core copies, including copies evaluated by config loaders. */
export const toolDefinitionInternal = Symbol.for(
	"@lucidcms/core/tool-definition-internal",
);

export const toolDefinitionBase = <
	const Key extends string,
	Description,
>(options: {
	key: Key;
	label?: AdminCopyInput;
	description: Description;
	input: ToolSchema;
	output: ToolSchema;
}) => ({
	type: "tool-definition" as const,
	key: options.key,
	label: normalizeCopy(options.label),
	description: options.description,
	input: options.input,
	output: options.output,
});
