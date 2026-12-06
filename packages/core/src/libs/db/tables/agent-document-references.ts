import type { Generated } from "kysely";
import z from "zod";
import { agentReferenceSourceTypeSchema } from "../../agent/references.js";
import { defineTable } from "../client/table/definition.js";
import type { BooleanInt, TimestampImmutable } from "../types.js";

export const agentDocumentReferencesTable = defineTable(
	"lucid_agent_document_references",
	(adapter) => ({
		columns: {
			id: { schema: z.uuid(), type: "text" },
			conversation_id: { schema: z.uuid(), type: "text" },
			collection_key: { schema: z.string(), type: "text" },
			document_id: { schema: z.number().int(), type: "integer" },
			version_id: { schema: z.number().int().nullable(), type: "integer" },
			source: { schema: agentReferenceSourceTypeSchema, type: "text" },
			tool_key: { schema: z.string().nullable(), type: "text" },
			managed: {
				schema: z.union([
					z.literal(adapter.config.defaults.boolean.true),
					z.literal(adapter.config.defaults.boolean.false),
				]),
				type: "boolean",
			},
			created_at: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
		},
	}),
);

/** A document resource linked to a conversation. */
export interface LucidAgentDocumentReferences {
	id: string;
	conversation_id: string;
	collection_key: string;
	document_id: number;
	version_id: number | null;
	/** Whether a person attached it to a message or a tool linked it. */
	source: z.infer<typeof agentReferenceSourceTypeSchema>;
	/** Key of the tool that linked it, when `source` is "tool". */
	tool_key: string | null;
	/** Linked through the toolkit by a tool that manages it. Only the toolkit can unlink it. */
	managed: Generated<BooleanInt>;
	created_at: TimestampImmutable;
}
