import { afterAll, assert, beforeAll, expect, test } from "vitest";
import type { EmailRecipientKind } from "../../../libs/email/types.js";
import { copy, createTranslationStore } from "../../../libs/i18n/index.js";
import createToolkit from "../../../libs/toolkit/create-toolkit.js";
import createServiceContext from "../../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import getTestConfig from "../../../utils/test-helpers/get-test-config.js";
import syncLocales from "../../sync/sync-locales.js";
import { sendEmailJob } from "./send-email.js";

const fixture = getTestConfig();

let context: ServiceContext;
/** Sends through an adapter that refuses Bob and Carol and sends to everyone else. */
let refusingContext: ServiceContext;

beforeAll(async () => {
	const config = await fixture.getConfig();
	const database = await fixture.getDatabase();
	const translationStore = createTranslationStore({
		defaultLocale: "en",
		bundles: { en: { admin: {}, server: {} } },
	});
	//* the worker renders the template before it sends, so give it one
	const email = {
		...config.email,
		templates: { "system-alert": "<p>{{name}}</p>" },
	};
	context = createServiceContext({
		config: { ...config, email },
		database,
		translationStore,
	});
	refusingContext = createServiceContext({
		config: { ...config, email: { ...email, simulate: false } },
		database,
		translationStore,
		email: {
			type: "email-adapter",
			key: "refusing",
			send: async () => ({
				success: true,
				deliveryStatus: "sent",
				message: copy.literal("Sent"),
				rejectedRecipients: [
					{ email: "Bob@example.test", message: "550 No such user" },
					{ email: "carol@example.test", message: null },
				],
			}),
		},
	});
	await fixture.migrate();
	expect((await syncLocales(context)).error).toBeUndefined();
});
afterAll(() => fixture.destroy());

const createSystemEmail = async (props: {
	status: "scheduled" | "delivered";
	attempts: number;
	recipients?: Array<{ kind: EmailRecipientKind; address: string }>;
}) => {
	const email = await context.db.kysely
		.insertInto("lucid_emails")
		.values({
			from_address: "noreply@example.test",
			from_name: "Lucid",
			subject: "Storage is nearly full",
			template: "system-alert",
			priority: "normal",
			headers: null,
			data: { name: "Ops" },
			storage_strategy: null,
			type: "internal",
			is_system: 1,
			current_status: props.status,
			attempt_count: props.attempts,
			created_at: new Date().toISOString(),
		})
		.returning("id")
		.executeTakeFirstOrThrow();
	await context.db.kysely
		.insertInto("lucid_email_recipients")
		.values(
			(props.recipients ?? [{ kind: "to", address: "ops@example.test" }]).map(
				(recipient) => ({
					email_id: email.id,
					kind: recipient.kind,
					address: recipient.address,
					name: null,
					delivery_status: props.status,
					message: null,
				}),
			),
		)
		.execute();

	return email;
};

/** Stores a send of the email, scheduled unless an outcome is given. */
const createSend = (
	emailId: number,
	outcome: {
		delivery_status: "scheduled" | "sent";
		external_message_id: string | null;
	} = {
		delivery_status: "scheduled",
		external_message_id: null,
	},
) =>
	context.db.kysely
		.insertInto("lucid_email_transactions")
		.values({
			email_id: emailId,
			message: null,
			adapter_key: context.email.key,
			adapter_data: null,
			simulate: 1,
			...outcome,
		})
		.returning("id")
		.executeTakeFirstOrThrow();

/** Returns recipient statuses in insertion order. */
const readStatus = async (emailId: number) => {
	const email = await context.db.kysely
		.selectFrom("lucid_emails")
		.select(["current_status", "attempt_count"])
		.where("id", "=", emailId)
		.executeTakeFirstOrThrow();
	const recipients = await context.db.kysely
		.selectFrom("lucid_email_recipients")
		.select(["address", "delivery_status", "message"])
		.where("email_id", "=", emailId)
		.orderBy("id", "asc")
		.execute();

	return { ...email, recipients };
};

test("delivers system emails, which are hidden from people but not from the worker", async () => {
	const email = await createSystemEmail({ status: "scheduled", attempts: 0 });
	const transaction = await createSend(email.id);

	//* the inline queue runs the job before enqueueing returns
	const enqueued = await createToolkit(context).jobs.enqueueSingle({
		job: sendEmailJob,
		payload: { emailId: email.id, transactionId: transaction.id },
		actor: { type: "system" },
	});
	assert(enqueued.data, JSON.stringify(enqueued.error));

	expect(await readStatus(email.id)).toEqual({
		current_status: "sent",
		attempt_count: 1,
		recipients: [
			{ address: "ops@example.test", delivery_status: "sent", message: null },
		],
	});
});

test("leaves a newer send's status when an older send finishes late", async () => {
	const email = await createSystemEmail({ status: "delivered", attempts: 1 });
	const [older] = await context.db.kysely
		.insertInto("lucid_email_transactions")
		.values(
			(["scheduled", "delivered"] as const).map((status) => ({
				email_id: email.id,
				delivery_status: status,
				message: null,
				adapter_key: context.email.key,
				adapter_data: null,
				external_message_id: null,
				simulate: 1,
			})),
		)
		.returning("id")
		.execute();
	assert(older);

	const enqueued = await createToolkit(context).jobs.enqueueSingle({
		job: sendEmailJob,
		payload: { emailId: email.id, transactionId: older.id },
		actor: { type: "system" },
	});
	assert(enqueued.data, JSON.stringify(enqueued.error));

	expect(await readStatus(email.id)).toEqual({
		current_status: "delivered",
		attempt_count: 2,
		recipients: [
			{
				address: "ops@example.test",
				delivery_status: "delivered",
				message: null,
			},
		],
	});
});

test("doesn't send again when a job is redelivered after the provider accepted it", async () => {
	const email = await createSystemEmail({ status: "delivered", attempts: 1 });
	const accepted = await createSend(email.id, {
		delivery_status: "sent",
		external_message_id: "message-accepted",
	});

	const enqueued = await createToolkit(context).jobs.enqueueSingle({
		job: sendEmailJob,
		payload: { emailId: email.id, transactionId: accepted.id },
		actor: { type: "system" },
	});
	assert(enqueued.data, JSON.stringify(enqueued.error));

	expect(await readStatus(email.id)).toEqual({
		current_status: "delivered",
		attempt_count: 1,
		recipients: [
			{
				address: "ops@example.test",
				delivery_status: "delivered",
				message: null,
			},
		],
	});
});

test("fails the recipients a provider refuses, and the email when one is on the to line", async () => {
	const ccRefused = await createSystemEmail({
		status: "scheduled",
		attempts: 0,
		recipients: [
			{ kind: "to", address: "ada@example.test" },
			{ kind: "cc", address: "carol@example.test" },
		],
	});
	const toRefused = await createSystemEmail({
		status: "scheduled",
		attempts: 0,
		recipients: [
			{ kind: "to", address: "ada@example.test" },
			{ kind: "to", address: "bob@example.test" },
		],
	});

	for (const email of [ccRefused, toRefused]) {
		const transaction = await createSend(email.id);
		const enqueued = await createToolkit(refusingContext).jobs.enqueueSingle({
			job: sendEmailJob,
			payload: { emailId: email.id, transactionId: transaction.id },
			actor: { type: "system" },
		});
		assert(enqueued.data, JSON.stringify(enqueued.error));
	}

	expect(await readStatus(ccRefused.id)).toEqual({
		current_status: "sent",
		attempt_count: 1,
		recipients: [
			{ address: "ada@example.test", delivery_status: "sent", message: null },
			{
				address: "carol@example.test",
				delivery_status: "failed",
				message: null,
			},
		],
	});
	expect(await readStatus(toRefused.id)).toEqual({
		current_status: "failed",
		attempt_count: 1,
		recipients: [
			{ address: "ada@example.test", delivery_status: "sent", message: null },
			{
				address: "bob@example.test",
				delivery_status: "failed",
				message: "550 No such user",
			},
		],
	});
});
