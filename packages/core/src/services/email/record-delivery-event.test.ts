import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { EmailRecipientKind } from "../../libs/email/types.js";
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

const createEmail = async (
	recipients: Array<{ kind: EmailRecipientKind; address: string }> = [
		{ kind: "to", address: "ada@example.test" },
	],
) => {
	const email = await context.db.kysely
		.insertInto("lucid_emails")
		.values({
			from_address: "noreply@example.test",
			from_name: "Lucid",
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
	await context.db.kysely
		.insertInto("lucid_email_recipients")
		.values(
			recipients.map((recipient) => ({
				email_id: email.id,
				kind: recipient.kind,
				address: recipient.address,
				name: null,
				delivery_status: "sent" as const,
				message: null,
			})),
		)
		.execute();

	return email.id;
};

const createSend = (emailId: number, externalMessageId: string) =>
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
		})
		.executeTakeFirstOrThrow();

/** Reads delivery states in recipient insertion order. */
const readStatus = async (emailId: number) => {
	const email = await context.db.kysely
		.selectFrom("lucid_emails")
		.select("current_status")
		.where("id", "=", emailId)
		.executeTakeFirstOrThrow();
	const recipients = await context.db.kysely
		.selectFrom("lucid_email_recipients")
		.select(["address", "delivery_status", "message"])
		.where("email_id", "=", emailId)
		.orderBy("id", "asc")
		.execute();

	return { email: email.current_status, recipients };
};

const record = (
	externalMessageId: string,
	status: Parameters<typeof recordDeliveryEvent>[1]["status"],
	at: string,
	options: { recipients?: string[]; message?: string | null } = {},
) =>
	recordDeliveryEvent(context, {
		externalMessageId,
		recipients: options.recipients ?? ["ada@example.test"],
		status,
		occurredAt: new Date(at),
		...(options.message !== undefined && { message: options.message }),
	}).then((result) => result.data);

test("records events in order, skipping ones older than the last event", async () => {
	const emailId = await createEmail();
	await createSend(emailId, "message-ordered");

	expect([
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
		recipients: [
			{
				address: "ada@example.test",
				delivery_status: "bounced",
				message: "550 No such user",
			},
		],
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

test("tracks each recipient, showing the most pressing to status on the email", async () => {
	const emailId = await createEmail([
		{ kind: "to", address: "ada@example.test" },
		{ kind: "to", address: "bob@example.test" },
		{ kind: "cc", address: "carol@example.test" },
	]);
	await createSend(emailId, "message-many");
	const at = "2026-11-28T10:00:00Z";

	await record("message-many", "delivered", at, {
		recipients: ["Ada@Example.test"],
	});
	expect((await readStatus(emailId)).email).toBe("sent");

	await record("message-many", "delivered", at, {
		recipients: ["bob@example.test"],
	});
	await record("message-many", "complained", at, {
		recipients: ["carol@example.test"],
	});
	//* A CC complaint changes only that recipient's status.
	expect((await readStatus(emailId)).email).toBe("delivered");

	await record("message-many", "bounced", "2026-11-28T10:01:00Z", {
		recipients: ["bob@example.test"],
		message: "550 No such user",
	});

	expect(
		await record("message-many", "delivered", at, {
			recipients: ["someone-else@example.test"],
		}),
	).toBe("stale");
	expect(await record("message-unknown", "delivered", at)).toBe("not-found");
	expect(await readStatus(emailId)).toEqual({
		email: "bounced",
		recipients: [
			{
				address: "ada@example.test",
				delivery_status: "delivered",
				message: null,
			},
			{
				address: "bob@example.test",
				delivery_status: "bounced",
				message: "550 No such user",
			},
			{
				address: "carol@example.test",
				delivery_status: "complained",
				message: null,
			},
		],
	});
});

test("ignores events for a resent email's earlier send", async () => {
	const emailId = await createEmail();
	await createSend(emailId, "message-first-send");
	await createSend(emailId, "message-resend");

	expect(
		await record("message-first-send", "bounced", "2026-11-28T10:05:00Z"),
	).toBe("stale");
	expect(
		await record("message-resend", "delivered", "2026-11-28T10:00:00Z"),
	).toBe("updated");
	expect((await readStatus(emailId)).email).toBe("delivered");
});

test("ignores an event once a retried send replaces its message ID", async () => {
	const emailId = await createEmail();
	await createSend(emailId, "message-replaced");
	//* a retry stores its new ID once the event has looked the send up
	const lookup = EmailTransactionsRepository.prototype.selectSingle;
	const spy = vi
		.spyOn(EmailTransactionsRepository.prototype, "selectSingle")
		.mockImplementationOnce(async function (
			this: EmailTransactionsRepository,
			props,
		) {
			const result = await lookup.call(this, props);
			await context.db.kysely
				.updateTable("lucid_email_transactions")
				.set({ external_message_id: "message-after-retry" })
				.where("email_id", "=", emailId)
				.execute();
			return result;
		});

	expect(
		await record("message-replaced", "delivered", "2026-11-28T10:00:00Z"),
	).toBe("stale");
	expect(await readStatus(emailId)).toEqual({
		email: "sent",
		recipients: [
			{ address: "ada@example.test", delivery_status: "sent", message: null },
		],
	});
	spy.mockRestore();
});
