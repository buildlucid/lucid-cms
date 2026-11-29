import type { Generated } from "kysely";
import z from "zod";
import {
	emailDeliveryStatusSchema,
	emailRecipientKindSchema,
} from "../../../schemas/email.js";
import type {
	EmailDeliveryStatus,
	EmailRecipientKind,
} from "../../email/types.js";
import { defineTable } from "../client/table/definition.js";
import type { TimestampImmutable, TimestampMutable } from "../types.js";

export const emailRecipientsTable = defineTable(
	"lucid_email_recipients",
	() => ({
		columns: {
			id: {
				schema: z.number(),
				type: "primary",
			},
			email_id: {
				schema: z.number(),
				type: "integer",
			},
			kind: {
				schema: emailRecipientKindSchema,
				type: "text",
			},
			address: {
				schema: z.string(),
				type: "text",
			},
			name: {
				schema: z.string().nullable(),
				type: "text",
			},
			delivery_status: {
				schema: emailDeliveryStatusSchema,
				type: "text",
			},
			message: {
				schema: z.string().nullable(),
				type: "text",
			},
			last_event_at: {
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
	}),
);

export interface LucidEmailRecipients {
	id: Generated<number>;
	email_id: number;
	kind: EmailRecipientKind;
	address: string;
	name: string | null;
	delivery_status: EmailDeliveryStatus;
	/** Provider reason for the status, such as a bounce response. */
	message: string | null;
	/** When this recipient's latest recorded provider event occurred. */
	last_event_at: TimestampMutable;
	created_at: TimestampImmutable;
	updated_at: TimestampMutable;
}
