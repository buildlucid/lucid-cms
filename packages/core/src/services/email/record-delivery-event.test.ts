import { afterAll, beforeAll, expect, test } from "vitest";
import { createTranslationStore } from "../../libs/i18n/index.js";
import { EmailTransactionsRepository } from "../../libs/repositories/index.js";
import createServiceContext from "../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../utils/services/types.js";
import getTestConfig from "../../utils/test-helpers/get-test-config.js";
import recordDeliveryEvent from "./record-delivery-event.js";

const fixture = getTestConfig();

let context: ServiceContext;

beforeAll(async () => {
	context = createServiceContext({
		config: await fixture.getConfig(),
		database: await fixture.getDatabase(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: { en: { admin: {}, server: {} } },
		}),
	});
	await fixture.migrate();
});
afterAll(() => fixture.destroy());

const createEmail = async (to = "ada@example.test") => {
	const email = await context.db.kysely
		.insertInto("lucid_emails")
		.values({
			from_address: "noreply@example.test",
			from_name: "Lucid",
			to_address: to,
			subject: "Welcome",
			template: "welcome",
			priority: "normal",
			headers: null,
			data: {},
			storage_strategy: null,
			type: "external",
			is_system: 0,
			current_status: "sent",
			attempt_count: 1,
			created_at: new Date().toISOString(),
		})
		.returning("id")
		.executeTakeFirstOrThrow();

	return email.id;
};

/** Stores a send of the email that the adapter recorded at `sentAt` under `externalMessageId`. */
const createSend = (
	emailId: number,
	externalMessageId: string,
	sentAt = new Date(),
) =>
	context.db.kysely
		.insertInto("lucid_email_transactions")
		.values({
			email_id: emailId,
			delivery_status: "sent",
			message: null,
			strategy_identifier: "test",
			strategy_data: null,
			external_message_id: externalMessageId,
			simulate: 0,
			updated_at: sentAt.toISOString(),
		})
		.executeTakeFirstOrThrow();

/** Reads the email's status, and its sends' statuses and reasons, oldest send first. */
const readStatus = async (emailId: number) => {
	const email = await context.db.kysely
		.selectFrom("lucid_emails")
		.select("current_status")
		.where("id", "=", emailId)
		.executeTakeFirstOrThrow();
	const sends = await context.db.kysely
		.selectFrom("lucid_email_transactions")
		.select(["delivery_status", "message"])
		.where("email_id", "=", emailId)
		.orderBy("id", "asc")
		.execute();

	return { email: email.current_status, sends };
};

const record = (
	externalMessageId: string,
	status: Parameters<typeof recordDeliveryEvent>[1]["status"],
	at: string,
	options: { recipient?: string; message?: string | null } = {},
) =>
	recordDeliveryEvent(context, {
		externalMessageId,
		status,
		occurredAt: new Date(at),
		...options,
	}).then((result) => result.data);

test("records events in order, skipping ones older than the last event", async () => {
	const emailId = await createEmail();
	await createSend(
		emailId,
		"message-ordered",
		new Date("2026-11-28T10:00:05Z"),
	);

	expect([
		//* an event from before the send stored its ID still replaces `sent`
		await record("message-ordered", "delayed", "2026-11-28T10:00:02Z", {
			message: "451 Try again later",
		}),
		await record("message-ordered", "bounced", "2026-11-28T10:05:00Z", {
			message: "550 No such user",
		}),
		await record("message-ordered", "delayed", "2026-11-28T10:01:00Z"),
	]).toEqual(["updated", "updated", "stale"]);
	expect(await readStatus(emailId)).toEqual({
		email: "bounced",
		sends: [{ delivery_status: "bounced", message: "550 No such user" }],
	});
});

test("keeps older events out once a provider reports the email sent", async () => {
	const emailId = await createEmail();
	await createSend(emailId, "message-provider-sent");

	expect([
		await record("message-provider-sent", "sent", "2026-11-28T10:04:00Z"),
		await record("message-provider-sent", "scheduled", "2026-11-28T10:03:00Z"),
		await record("message-provider-sent", "sent", "2026-11-28T10:04:00Z"),
	]).toEqual(["updated", "stale", "stale"]);
});

test("settles events from the same moment on the outcome", async () => {
	const deferredFirst = await createEmail();
	await createSend(deferredFirst, "message-deferred-first");
	const deliveredFirst = await createEmail();
	await createSend(deliveredFirst, "message-delivered-first");
	const at = "2026-11-28T10:00:00Z";

	expect([
		await record("message-deferred-first", "delayed", at),
		await record("message-deferred-first", "delivered", at),
		await record("message-delivered-first", "delivered", at),
		await record("message-delivered-first", "delayed", at),
	]).toEqual(["updated", "updated", "updated", "stale"]);
	expect((await readStatus(deferredFirst)).email).toBe("delivered");
	expect((await readStatus(deliveredFirst)).email).toBe("delivered");
});

test("counts only the email's to addresses, and skips unknown messages", async () => {
	const emailId = await createEmail(
		'"Lovelace, Ada" <ada@example.test>, bob@example.test',
	);
	await createSend(emailId, "message-to");
	const at = "2026-11-28T10:00:00Z";

	expect([
		await record("message-to", "bounced", at, { recipient: "cc@example.test" }),
		await record("message-unknown", "delivered", at),
		await record("message-to", "delivered", at, {
			recipient: "Ada@Example.test",
		}),
	]).toEqual(["other-recipient", "not-found", "updated"]);
	expect((await readStatus(emailId)).email).toBe("delivered");
});

test("keeps a resent email's status on its newest send", async () => {
	const emailId = await createEmail();
	await createSend(emailId, "message-first-send");
	await createSend(emailId, "message-resend");

	await record("message-resend", "delivered", "2026-11-28T10:00:00Z");
	await record("message-first-send", "bounced", "2026-11-28T10:05:00Z");

	expect(await readStatus(emailId)).toEqual({
		email: "delivered",
		sends: [
			{ delivery_status: "bounced", message: null },
			{ delivery_status: "delivered", message: null },
		],
	});
});

test("doesn't record an event once a retried send has a new message ID", async () => {
	const emailId = await createEmail();
	await createSend(emailId, "message-replaced");
	const send = await context.db.kysely
		.selectFrom("lucid_email_transactions")
		.select("id")
		.where("external_message_id", "=", "message-replaced")
		.executeTakeFirstOrThrow();
	const EmailTransactions = new EmailTransactionsRepository(context.db);

	//* the event looked the send up before a retry replaced its ID
	const applied = await EmailTransactions.recordEvent({
		id: send.id,
		externalMessageId: "message-before-retry",
		status: "delivered",
		occurredAt: new Date().toISOString(),
	});

	expect(applied.data).toBe(false);
	expect((await readStatus(emailId)).sends).toEqual([
		{ delivery_status: "sent", message: null },
	]);
});
