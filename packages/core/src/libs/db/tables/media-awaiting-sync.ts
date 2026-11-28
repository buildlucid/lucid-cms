import z from "zod";
import { defineTable } from "../client/table/definition.js";
import type { BooleanInt, TimestampImmutable } from "../types.js";

export const mediaAwaitingSyncTable = defineTable(
	"lucid_media_awaiting_sync",
	(adapter) => ({
		columns: {
			key: {
				schema: z.string(),
				type: "text",
			},
			adapter_key: {
				schema: z.string(),
				type: "text",
			},
			public: {
				schema: z.union([
					z.literal(adapter.config.defaults.boolean.true),
					z.literal(adapter.config.defaults.boolean.false),
				]),
				type: "boolean",
			},
			timestamp: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
		},
	}),
);

export interface LucidMediaAwaitingSync {
	key: string;
	adapter_key: string;
	public: BooleanInt;
	timestamp: TimestampImmutable;
}
