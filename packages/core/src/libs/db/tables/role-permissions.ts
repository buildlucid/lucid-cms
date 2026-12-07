import type { Generated } from "kysely";
import z from "zod";
import type {
	BooleanInt,
	TimestampImmutable,
	TimestampMutable,
} from "../types.js";
import defineCoreTable from "./define-core-table.js";

export const rolePermissionsTable = defineCoreTable(
	"lucid_role_permissions",
	(adapter) => ({
		columns: {
			id: {
				schema: z.number(),
				type: "primary",
			},
			role_id: {
				schema: z.number(),
				type: "integer",
			},
			permission: {
				schema: z.string(),
				type: "text",
			},
			core: {
				schema: z.union([
					z.literal(adapter.config.defaults.boolean.true),
					z.literal(adapter.config.defaults.boolean.false),
				]),
				type: "boolean",
			},
			created_at: {
				schema: z.union([z.string(), z.date()]).nullable(),
				type: "timestamp",
			},
			updated_at: {
				schema: z.union([z.string(), z.date()]).nullable(),
				type: "timestamp",
			},
		},
	}),
);

export interface LucidRolePermissions {
	id: Generated<number>;
	role_id: number;
	permission: string;
	core: BooleanInt;
	created_at: TimestampImmutable;
	updated_at: TimestampMutable;
}
