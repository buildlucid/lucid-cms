import z from "zod";
import type { TimestampImmutable } from "../types.js";
import defineCoreTable from "./define-core-table.js";

export const agentCompactionsTable = defineCoreTable(
	"lucid_agent_compactions",
	() => ({
		columns: {
			id: { schema: z.uuid(), type: "text" },
			conversation_id: { schema: z.uuid(), type: "text" },
			run_id: { schema: z.uuid().nullable(), type: "text" },
			through_position: {
				schema: z.number().int().positive(),
				type: "integer",
			},
			summary: { schema: z.string(), type: "text" },
			created_at: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
		},
	}),
);

export interface LucidAgentCompactions {
	id: string;
	conversation_id: string;
	/** Null once the run that wrote it is deleted. */
	run_id: string | null;
	through_position: number;
	summary: string;
	created_at: TimestampImmutable;
}
