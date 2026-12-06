import type { ColumnType, Generated, JSONColumnType } from "kysely";
import z from "zod";
import {
	emailDeliveryStatusSchema,
	emailPrioritySchema,
	emailRecipientKindSchema,
	emailTypeSchema,
} from "../../../schemas/email.js";
import type { EmailStorageConfig } from "../../email/storage/types.js";
import type {
	EmailAddress,
	EmailDeliveryStatus,
	EmailHeaders,
	EmailPriority,
	EmailType,
} from "../../email/types.js";
import { defineTable } from "../client/table/definition.js";
import type {
	BooleanInt,
	TimestampImmutable,
	TimestampMutable,
} from "../types.js";

const emailStorageRuleSchema = z.union([
	z.strictObject({
		encrypt: z.literal(true),
		redact: z.literal(true).optional(),
		previewFallback: z.unknown().optional(),
	}),
	z.strictObject({
		redact: z.literal(true),
		encrypt: z.literal(true).optional(),
		previewFallback: z.unknown().optional(),
	}),
	z.strictObject({
		neverStore: z.literal(true),
		previewFallback: z.unknown().optional(),
	}),
]);

export const emailsTable = defineTable("lucid_emails", (adapter) => ({
	columns: {
		id: {
			schema: z.number(),
			type: "primary",
		},
		from_address: {
			schema: z.string(),
			type: "text",
		},
		from_name: {
			schema: z.string(),
			type: "text",
		},
		subject: {
			schema: z.string(),
			type: "text",
		},
		template: {
			schema: z.string(),
			type: "text",
		},
		priority: {
			schema: emailPrioritySchema,
			type: "text",
		},
		headers: {
			schema: z.record(z.string(), z.string()).nullable(),
			type: "json",
		},
		reply_to: {
			schema: z
				.array(z.object({ email: z.string(), name: z.string().optional() }))
				.nullable(),
			type: "json",
		},
		data: {
			schema: z.record(z.string(), z.unknown()).nullable(),
			type: "json",
		},
		storage_strategy: {
			schema: z.record(z.string(), emailStorageRuleSchema).nullable(),
			type: "json",
		},
		type: {
			schema: emailTypeSchema,
			type: "text",
		},
		is_system: {
			schema: z.union([
				z.literal(adapter.config.defaults.boolean.true),
				z.literal(adapter.config.defaults.boolean.false),
			]),
			type: "boolean",
		},
		current_status: {
			schema: emailDeliveryStatusSchema,
			type: "text",
		},
		attempt_count: {
			schema: z.number(),
			type: "integer",
		},
		last_attempted_at: {
			schema: z.union([z.string(), z.date()]).nullable(),
			type: "timestamp",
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
	results: {
		attachments: {
			schema: z
				.array(
					z.object({
						type: z.literal("url"),
						url: z.string(),
						filename: z.string(),
						content_type: z.string().nullable(),
						disposition: z.union([
							z.literal("attachment"),
							z.literal("inline"),
						]),
						content_id: z.string().nullable(),
						order: z.number(),
					}),
				)
				.optional(),
		},
		recipients: {
			schema: z
				.array(
					z.object({
						kind: emailRecipientKindSchema,
						address: z.string(),
						name: z.string().nullable(),
						delivery_status: emailDeliveryStatusSchema,
						message: z.string().nullable(),
					}),
				)
				.optional(),
		},
		adapter_data: {},
	},
	query: {
		filters: {
			fromAddress: "from_address",
			subject: "subject",
			type: "type",
			template: "template",
			priority: "priority",
			isSystem: "is_system",
			currentStatus: "current_status",
			attemptCount: "attempt_count",
			lastAttemptedAt: "last_attempted_at",
			createdAt: "created_at",
			updatedAt: "updated_at",
		},
		sorts: {
			attemptCount: "attempt_count",
			lastAttemptedAt: "last_attempted_at",
			createdAt: "created_at",
			updatedAt: "updated_at",
		},
		operators: {
			subject: "contains",
			template: "contains",
		},
	} as const,
}));

export interface LucidEmails {
	id: Generated<number>;
	from_address: string;
	from_name: string;
	subject: string;
	template: string;
	priority: EmailPriority;
	headers: JSONColumnType<
		EmailHeaders,
		EmailHeaders | null,
		EmailHeaders | null
	>;
	reply_to: JSONColumnType<
		EmailAddress[],
		EmailAddress[] | null,
		EmailAddress[] | null
	>;
	data: JSONColumnType<
		Record<string, unknown>,
		Record<string, unknown> | null,
		Record<string, unknown> | null
	>;
	storage_strategy: JSONColumnType<
		EmailStorageConfig,
		EmailStorageConfig | null,
		EmailStorageConfig | null
	>;
	type: EmailType;
	is_system: ColumnType<BooleanInt, BooleanInt | undefined, BooleanInt>;
	current_status: EmailDeliveryStatus;
	attempt_count: number;
	last_attempted_at: TimestampMutable;
	created_at: TimestampImmutable;
	updated_at: TimestampMutable;
}
