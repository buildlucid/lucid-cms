import z from "zod";
import type { BooleanInt } from "../types.js";
import defineCoreTable from "./define-core-table.js";

export const agentRoutineToolsTable = defineCoreTable(
	"lucid_agent_routine_tools",
	(adapter) => ({
		columns: {
			routine_id: { schema: z.uuid(), type: "text" },
			tool_key: { schema: z.string(), type: "text" },
			requires_confirmation: {
				schema: z
					.union([
						z.literal(adapter.config.defaults.boolean.true),
						z.literal(adapter.config.defaults.boolean.false),
					])
					.nullable(),
				type: "boolean",
			},
		},
	}),
);

/** A routine's settings for one tool. Null settings use the tool's defaults. */
export interface LucidAgentRoutineTools {
	routine_id: string;
	tool_key: string;
	requires_confirmation: BooleanInt | null;
}
