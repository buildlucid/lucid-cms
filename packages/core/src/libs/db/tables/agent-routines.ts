import type { Generated, JSONColumnType } from "kysely";
import z from "zod";
import {
	agentRoutineConversationModeSchema,
	agentRoutineSourceSchema,
} from "../../../schemas/agent.js";
import type {
	ContentEvent,
	AiModelSelection,
} from "../../../types/response.js";
import { aiModelSelectionSchema } from "../../agent/model-selection.js";
import { contentEventsSchema } from "../../events/content-events.js";
import { defineTable } from "../client/table/definition.js";
import type {
	BooleanInt,
	TimestampDefaulted,
	TimestampImmutable,
	TimestampMutable,
} from "../types.js";

export const agentRoutinesTable = defineTable(
	"lucid_agent_routines",
	(adapter) => ({
		columns: {
			id: { schema: z.uuid(), type: "text" },
			agent_key: { schema: z.string(), type: "text" },
			key: { schema: z.string().nullable(), type: "text" },
			source: { schema: agentRoutineSourceSchema, type: "text" },
			label: { schema: z.string(), type: "text" },
			instructions: { schema: z.string(), type: "text" },
			conversation_mode: {
				schema: agentRoutineConversationModeSchema,
				type: "text",
			},
			conversation_id: { schema: z.uuid().nullable(), type: "text" },
			model_selection: {
				schema: aiModelSelectionSchema.nullable(),
				type: "json",
			},
			cron: { schema: z.string().nullable(), type: "text" },
			timezone: { schema: z.string().nullable(), type: "text" },
			events: { schema: contentEventsSchema.nullable(), type: "json" },
			enabled: {
				schema: z.union([
					z.literal(adapter.config.defaults.boolean.true),
					z.literal(adapter.config.defaults.boolean.false),
				]),
				type: "boolean",
			},
			user_id: { schema: z.number().nullable(), type: "integer" },
			next_run_at: {
				schema: z.union([z.string(), z.date()]).nullable(),
				type: "timestamp",
			},
			created_at: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
			updated_at: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
		},
		query: {
			filters: { label: "label", agentKey: "agent_key", ownerId: "user_id" },
			sorts: {
				label: "label",
				createdAt: "created_at",
				updatedAt: "updated_at",
			},
			operators: { label: "contains" },
		},
	}),
);

/** Routines defined in code are synced from config and act as the system; the rest belong to their user. */
export interface LucidAgentRoutines {
	id: string;
	agent_key: string;
	/** Only set for routines defined in code. */
	key: string | null;
	source: z.infer<typeof agentRoutineSourceSchema>;
	/** The label typed in the admin, or a code routine's label in the default language. */
	label: string;
	instructions: string;
	conversation_mode: Generated<
		z.infer<typeof agentRoutineConversationModeSchema>
	>;
	conversation_id: string | null;
	/** Null uses the agent's default model. */
	model_selection: JSONColumnType<
		AiModelSelection | null,
		AiModelSelection | null | undefined,
		AiModelSelection | null
	>;
	/** Null when the routine only runs on events. */
	cron: string | null;
	timezone: string | null;
	/** Matching content events, or null when none are configured. */
	events: JSONColumnType<
		ContentEvent[] | null,
		ContentEvent[] | null | undefined,
		ContentEvent[] | null
	>;
	enabled: Generated<BooleanInt>;
	user_id: number | null;
	next_run_at: TimestampMutable;
	created_at: TimestampImmutable;
	updated_at: TimestampDefaulted;
}
