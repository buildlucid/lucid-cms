import { randomUUID } from "node:crypto";
import { afterAll, assert, beforeAll, expect, test, vi } from "vitest";
import constants from "../../constants/constants.js";
import defineCollection from "../../libs/collection/define-collection.js";
import field from "../../libs/collection/definitions/fields/field.js";
import { createTranslationStore } from "../../libs/i18n/index.js";
import { consumeJob } from "../../libs/jobs/consume/index.js";
import { enqueueJob } from "../../libs/jobs/enqueue.js";
import { notifications } from "../../libs/notifications/lucid-notifications.js";
import { getCollectionPermission } from "../../libs/permission/collection-permissions.js";
import type { LucidUser } from "../../types/hono.js";
import createServiceContext from "../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../utils/services/types.js";
import { createTestQueueAdapter } from "../../utils/test-helpers/create-jobs-context.js";
import getTestConfig from "../../utils/test-helpers/get-test-config.js";
import getMultiple from "./get-multiple.js";
import getPreferences from "./get-preferences.js";
import getSummary from "./get-summary.js";
import { sendNotificationEmailsJob } from "./jobs/send-emails.js";
import resolve from "./resolve.js";
import send from "./send.js";
import updateMultiple from "./update-multiple.js";
import updatePreferences from "./update-preferences.js";
import updateTypeSettings from "./update-type-settings.js";
import upsert from "./upsert.js";

const fixture = getTestConfig();
let context: ServiceContext;
let author: number;
let reviewer: number;
let bystander: number;
let editor: number;

beforeAll(async () => {
	const config = await fixture.getConfig();
	context = createServiceContext({
		config: { ...config, email: { ...config.email, simulate: true } },
		database: await fixture.getDatabase(),
		queue: createTestQueueAdapter(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: { en: { admin: {}, server: {} } },
		}),
	});
	await fixture.migrate();

	const createUser = async () => {
		const user = await context.db.kysely
			.insertInto("lucid_users")
			.values({
				email: `${randomUUID()}@example.test`,
				username: randomUUID(),
				secret: "test",
				super_admin: true,
			})
			.returning(["id"])
			.executeTakeFirstOrThrow();
		return user.id;
	};
	author = await createUser();
	reviewer = await createUser();
	bystander = await createUser();
	editor = await createUser();
});
afterAll(async () => {
	await fixture.destroy();
});

const inbox = async (userId: number, status = "inbox") => {
	const listed = await getMultiple(context, {
		userId,
		query: { filter: { status: { value: status } }, page: 1, perPage: 50 },
	});
	assert(listed.data, JSON.stringify(listed.error));
	return listed.data.data;
};
const row = async (id: number) =>
	context.db.kysely
		.selectFrom("lucid_notifications")
		.select(["resolved_at", "fingerprint"])
		.where("id", "=", id)
		.executeTakeFirstOrThrow();
const emailState = (id: number) =>
	context.db.kysely
		.selectFrom("lucid_notification_recipients")
		.select(["user_id", "email_due_at"])
		.where("notification_id", "=", id)
		.execute();
const emailsTo = async (userId: number) =>
	(
		await context.db.kysely
			.selectFrom("lucid_emails")
			.innerJoin(
				"lucid_email_recipients",
				"lucid_email_recipients.email_id",
				"lucid_emails.id",
			)
			.innerJoin(
				"lucid_users",
				"lucid_users.email",
				"lucid_email_recipients.address",
			)
			.select("lucid_emails.id")
			.where("lucid_users.id", "=", userId)
			.execute()
	).length;
/** Runs the scheduled email job as if `minutesLater` minutes had passed. */
const sweep = async (minutesLater = 0, on = context) => {
	vi.useFakeTimers({ toFake: ["Date"] });
	try {
		vi.setSystemTime(Date.now() + minutesLater * 60_000);
		const enqueued = await enqueueJob(on, {
			job: sendNotificationEmailsJob,
			payload: null,
		});
		assert(enqueued.data, JSON.stringify(enqueued.error));
		expect(await consumeJob(on, { jobId: enqueued.data.jobId })).toEqual({
			type: "completed",
		});
	} finally {
		vi.useRealTimers();
	}
};
const reviewDelay = notifications.requests.reviewRequested.email.delayMinutes;
const sendReview = (requestId: number, key?: string) =>
	send(context, {
		definition: notifications.requests.reviewRequested,
		key,
		recipients: [reviewer, author],
		actorUserId: author,
		data: { requestId, title: "Spring launch" },
	});

test("a send reaches its recipients, never the actor, and a keyed resend is a no-op", async () => {
	const first = await sendReview(1, "requests:1:review");
	assert(first.data?.id, JSON.stringify(first.error));
	const again = await sendReview(1, "requests:1:review");
	expect(again.data?.id).toBe(first.data.id);

	const listed = await inbox(reviewer);
	expect(listed.map((notification) => notification.id)).toContain(
		first.data.id,
	);
	const notification = listed.find((entry) => entry.id === first.data.id);
	expect(notification?.title).toBe("Review requested: Spring launch");
	expect(notification?.actionRequired).toBe(true);
	expect(notification?.actor?.id).toBe(author);
	expect(notification?.readAt).toBeNull();
	expect(await inbox(author)).toEqual([]);
});

test("resolving clears the to-do and a later send reopens it unread", async () => {
	const first = await sendReview(2, "requests:2:review");
	assert(first.data?.id);
	expect(
		(
			await updateMultiple(context, {
				userId: reviewer,
				ids: [first.data.id],
				read: true,
			})
		).error,
	).toBeUndefined();

	const resolved = await resolve(context, {
		definition: notifications.requests.reviewRequested,
		key: "requests:2:review",
	});
	expect(resolved.error).toBeUndefined();
	expect((await row(first.data.id)).resolved_at).not.toBeNull();
	expect(
		(await inbox(reviewer, "actionRequired")).map((entry) => entry.id),
	).not.toContain(first.data.id);

	const reopened = await sendReview(2, "requests:2:review");
	expect(reopened.data?.id).toBe(first.data.id);
	const after = await row(first.data.id);
	expect(after.resolved_at).toBeNull();
	const listed = await inbox(reviewer, "unread");
	expect(listed.map((entry) => entry.id)).toContain(first.data.id);
});

test("an upsert refreshes content quietly and only re-notifies when the fingerprint changes", async () => {
	const key = "system:storage";
	const first = await upsert(context, {
		definition: notifications.system.storageThresholdReached,
		key,
		fingerprint: "80",
		data: {
			thresholdPercent: 80,
			percentUsed: 82,
			storageUsed: 820,
			storageLimit: 1000,
			storageRemaining: 180,
		},
	});
	assert(first.data?.id, JSON.stringify(first.error));
	expect(
		(
			await updateMultiple(context, {
				userId: reviewer,
				ids: [first.data.id],
				read: true,
			})
		).error,
	).toBeUndefined();

	const same = await upsert(context, {
		definition: notifications.system.storageThresholdReached,
		key,
		fingerprint: "80",
		data: {
			thresholdPercent: 80,
			percentUsed: 85,
			storageUsed: 850,
			storageLimit: 1000,
			storageRemaining: 150,
		},
	});
	expect(same.data?.id).toBe(first.data.id);
	const quiet = (await inbox(reviewer)).find(
		(entry) => entry.id === first.data.id,
	);
	expect(quiet?.title).toBe("Media storage is 85% full");
	expect(quiet?.readAt).not.toBeNull();

	const climbed = await upsert(context, {
		definition: notifications.system.storageThresholdReached,
		key,
		fingerprint: "90",
		data: {
			thresholdPercent: 90,
			percentUsed: 91,
			storageUsed: 910,
			storageLimit: 1000,
			storageRemaining: 90,
		},
	});
	expect(climbed.data?.id).toBe(first.data.id);
	const loud = (await inbox(reviewer)).find(
		(entry) => entry.id === first.data.id,
	);
	expect(loud?.readAt).toBeNull();
});

test("an upsert keeps the audience in step and emails people it adds", async () => {
	const key = "requests:9:failed";
	const failed = (recipients: number[], fingerprint?: string) =>
		upsert(context, {
			definition: notifications.requests.failed,
			key,
			fingerprint,
			recipients,
			data: { requestId: 9, title: "Spring launch", message: "Timed out" },
		});
	const emailJobs = async (id: number) =>
		(
			await context.db.kysely
				.selectFrom("lucid_jobs")
				.select(["job_id", "payload"])
				.where("job_key", "=", "core:send-notification-emails")
				.execute()
		).filter((job) => job.payload?.notificationId === id);
	const recipients = (id: number) =>
		context.db.kysely
			.selectFrom("lucid_notification_recipients")
			.select("user_id")
			.where("notification_id", "=", id)
			.execute();

	const first = await failed([reviewer], "job-1");
	assert(first.data?.id, JSON.stringify(first.error));
	const id = first.data.id;

	//* no fingerprint keeps the stored one, so adding someone stays quiet for everyone else
	expect((await failed([reviewer, bystander])).error).toBeUndefined();
	expect((await row(id)).fingerprint).toBe("job-1");
	const before = [await emailsTo(reviewer), await emailsTo(bystander)];
	const jobs = await emailJobs(id);
	expect(jobs).toHaveLength(2);
	for (const job of jobs) {
		expect(await consumeJob(context, { jobId: job.job_id })).toEqual({
			type: "completed",
		});
	}
	const emailed = await recipients(id);
	expect(emailed.map((recipient) => recipient.user_id).sort()).toEqual(
		[reviewer, bystander].sort(),
	);
	expect([await emailsTo(reviewer), await emailsTo(bystander)]).toEqual(
		before.map((count) => count + 1),
	);

	//* people who leave the audience are dropped rather than told again
	expect((await failed([bystander], "job-2")).error).toBeUndefined();
	expect((await row(id)).fingerprint).toBe("job-2");
	expect((await recipients(id)).map((recipient) => recipient.user_id)).toEqual([
		bystander,
	]);
});

test("types missing from the config are refused", async () => {
	const unregistered = await send(context, {
		definition: { ...notifications.requests.commented, key: "test:unknown" },
		recipients: [reviewer],
		data: { requestId: 1, title: "Spring launch", excerpt: "Hello" },
	});
	expect(unregistered.error?.status).toBe(404);
});

test("turning a type off suppresses it, and mandatory types stay on", async () => {
	const off = await updateTypeSettings(context, {
		type: notifications.requests.commented.key,
		enabled: false,
		email: false,
		roleIds: null,
		userId: author,
	});
	expect(off.error).toBeUndefined();
	const suppressed = await send(context, {
		definition: notifications.requests.commented,
		recipients: [reviewer],
		actorUserId: author,
		data: { requestId: 3, title: "Spring launch", excerpt: "Looks good" },
	});
	expect(suppressed.data).toEqual({ id: null });

	const forced = await updateTypeSettings(context, {
		type: notifications.system.storageThresholdReached.key,
		enabled: false,
		email: true,
		roleIds: null,
		userId: author,
	});
	expect(forced.error).toBeUndefined();
	const still = await upsert(context, {
		definition: notifications.system.storageThresholdReached,
		key: "storage-mandatory",
		data: {
			thresholdPercent: 100,
			percentUsed: 100,
			storageUsed: 1000,
			storageLimit: 1000,
			storageRemaining: 0,
		},
	});
	expect(still.data?.id).toEqual(expect.any(Number));
});

const asUser = (
	id: number,
	access: Pick<LucidUser, "superAdmin"> &
		Partial<Pick<LucidUser, "permissions">>,
): LucidUser => ({
	id,
	username: "",
	email: "",
	permissions: [],
	...access,
});

test("email preferences only list the types people could receive", async () => {
	const collectionKey = "notified-pages";
	const withPages: ServiceContext = {
		...context,
		config: {
			...context.config,
			collections: [
				defineCollection({
					key: collectionKey,
					mode: "multiple",
					details: { labels: { singular: "Page", plural: "Pages" } },
					fields: [field.text("title")],
				}),
			],
		},
	};
	const typesFor = async (permissions: LucidUser["permissions"]) => {
		const preferences = await getPreferences(withPages, {
			user: asUser(bystander, { superAdmin: false, permissions }),
		});
		assert(preferences.data, JSON.stringify(preferences.error));
		return preferences.data.map((entry) => entry.type);
	};

	const reviewRequested = notifications.requests.reviewRequested.key;
	expect(await typesFor([])).not.toContain(reviewRequested);
	expect(
		await typesFor([getCollectionPermission(collectionKey, "create-request")]),
	).not.toContain(reviewRequested);
	expect(
		await typesFor([
			getCollectionPermission(collectionKey, "read"),
			getCollectionPermission(collectionKey, "create-request"),
		]),
	).toContain(reviewRequested);
});

test("delayed emails only reach people who haven't read the notification or opted out", async () => {
	//* sends whatever earlier tests left due, so only this notification's emails are counted
	await sweep(reviewDelay + 1);
	const optOut = await updatePreferences(context, {
		userId: bystander,
		preferences: [
			{ type: notifications.requests.reviewRequested.key, email: false },
		],
	});
	expect(optOut.error).toBeUndefined();
	const preferences = await getPreferences(context, {
		user: asUser(bystander, { superAdmin: true }),
	});
	expect(
		preferences.data?.find(
			(entry) => entry.type === notifications.requests.reviewRequested.key,
		)?.email,
	).toBe(false);

	const sent = await send(context, {
		definition: notifications.requests.reviewRequested,
		key: "requests:4:review",
		recipients: [reviewer, bystander, editor],
		actorUserId: author,
		data: { requestId: 4, title: "Spring launch" },
	});
	assert(sent.data?.id, JSON.stringify(sent.error));
	const id = sent.data.id;
	const before = await Promise.all([reviewer, bystander, editor].map(emailsTo));
	expect(
		(await updateMultiple(context, { userId: reviewer, ids: [id], read: true }))
			.error,
	).toBeUndefined();

	await sweep();
	expect(
		(await emailState(id)).every(
			(recipient) => recipient.email_due_at !== null,
		),
	).toBe(true);

	await sweep(reviewDelay + 1);
	const after = await emailState(id);
	expect(after.every((recipient) => recipient.email_due_at === null)).toBe(
		true,
	);
	expect(
		await Promise.all([reviewer, bystander, editor].map(emailsTo)),
	).toEqual([before[0], before[1], (before[2] ?? 0) + 1]);
});

test("a project template for a type replaces its email and gets the type and data", async () => {
	const definition = notifications.requests.reviewRequested;
	const template = `${constants.notifications.emailTemplateDirectory}/${definition.key.replace(":", "/")}`;
	const withTemplate: ServiceContext = {
		...context,
		config: {
			...context.config,
			email: {
				...context.config.email,
				templates: {
					...context.config.email.templates,
					[template]: "{% props title: string, ...rest %}{{ title }}",
				},
			},
		},
	};

	const sent = await send(context, {
		definition,
		key: "requests:7:review",
		recipients: [editor],
		actorUserId: author,
		data: { requestId: 7, title: "Spring launch" },
	});
	assert(sent.data?.id, JSON.stringify(sent.error));
	await sweep(reviewDelay + 1, withTemplate);

	const email = await context.db.kysely
		.selectFrom("lucid_emails")
		.innerJoin(
			"lucid_email_recipients",
			"lucid_email_recipients.email_id",
			"lucid_emails.id",
		)
		.innerJoin(
			"lucid_users",
			"lucid_users.email",
			"lucid_email_recipients.address",
		)
		.select(["lucid_emails.template", "lucid_emails.data"])
		.where("lucid_users.id", "=", editor)
		.orderBy("lucid_emails.id", "desc")
		.executeTakeFirstOrThrow();
	expect(email.template).toBe(template);
	expect(
		typeof email.data === "string" ? JSON.parse(email.data) : email.data,
	).toMatchObject({
		type: definition.key,
		data: { requestId: 7, title: "Spring launch" },
	});
});

test("nobody is emailed about a notification resolved before its email is due", async () => {
	const sent = await send(context, {
		definition: notifications.requests.reviewRequested,
		key: "requests:5:review",
		recipients: [editor],
		actorUserId: author,
		data: { requestId: 5, title: "Spring launch" },
	});
	assert(sent.data?.id, JSON.stringify(sent.error));
	const before = await emailsTo(editor);
	const resolved = await resolve(context, {
		definition: notifications.requests.reviewRequested,
		key: "requests:5:review",
	});
	expect(resolved.error).toBeUndefined();

	await sweep(reviewDelay + 1);
	expect(await emailState(sent.data.id)).toEqual([
		{ user_id: editor, email_due_at: null },
	]);
	expect(await emailsTo(editor)).toBe(before);
});

test("a reopened notification is emailed again, unless it goes unsent past the expiry", async () => {
	const key = "requests:6:review";
	const sendAgain = () =>
		send(context, {
			definition: notifications.requests.reviewRequested,
			key,
			recipients: [editor],
			actorUserId: author,
			data: { requestId: 6, title: "Spring launch" },
		});

	const sent = await sendAgain();
	assert(sent.data?.id, JSON.stringify(sent.error));
	const id = sent.data.id;
	const before = await emailsTo(editor);
	await sweep(reviewDelay + 1);
	expect(await emailsTo(editor)).toBe(before + 1);

	expect(
		(
			await resolve(context, {
				definition: notifications.requests.reviewRequested,
				key,
			})
		).error,
	).toBeUndefined();
	expect((await sendAgain()).data?.id).toBe(id);
	expect((await emailState(id))[0]?.email_due_at).not.toBeNull();

	await sweep(constants.notifications.emailExpiryHours * 60 + reviewDelay + 1);
	expect(await emailState(id)).toEqual([
		{ user_id: editor, email_due_at: null },
	]);
	expect(await emailsTo(editor)).toBe(before + 1);
});

test("the summary counts unread and open to-dos, and mark all read clears them", async () => {
	const before = await getSummary(context, { userId: reviewer });
	assert(before.data);
	expect(before.data.unread).toBeGreaterThan(0);
	expect(before.data.actionRequired).toBeGreaterThan(0);

	expect(
		(await updateMultiple(context, { userId: reviewer, all: true, read: true }))
			.error,
	).toBeUndefined();
	const after = await getSummary(context, { userId: reviewer });
	expect(after.data?.unread).toBe(0);
	expect(after.data?.actionRequired).toBe(before.data.actionRequired);
});
