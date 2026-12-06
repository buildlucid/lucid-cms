import type { AgentLucidToolKey } from "@lucidcms/types";
import { copy } from "../../../../libs/i18n/index.js";
import { defineCoreTool } from "../../../../libs/tools/define-tool.js";
import { LucidError } from "../../../../utils/errors/index.js";
import type { WebToolOptions } from "../../helpers/web-tool-options.js";
import searchWeb from "./handler.js";
import { inputSchema, outputSchema } from "./schema.js";

export const webSearchToolKey = "lucid_web_search" satisfies AgentLucidToolKey;

/** Takes options `defineAgent` has already checked with `resolveWebToolOptions`. */
export const webSearchAgentTool = ({ allowedDomains }: WebToolOptions = {}) =>
	defineCoreTool({
		key: webSearchToolKey,
		label: copy("admin:core.tools.lucid_web_search.label"),
		description:
			"Search the public web for information. Returns up to five source URLs with excerpts, which may be cached. Queries go to an external provider and must not include private CMS content or secrets.",
		input: inputSchema,
		output: outputSchema,
		readOnly: true,
		agent: {
			outputVersion: 1,
			permissions: [],
			capabilities: { web: { search: true } },
			available: ({ aiAccess }) => aiAccess.includes("web_research"),
		},
		handler: async ({ context, input, execution }) => {
			const result = await searchWeb(context, {
				input,
				execution,
				allowedDomains,
			});
			if (result.error) throw new LucidError(result.error);
			return result.data;
		},
	}).agent;
