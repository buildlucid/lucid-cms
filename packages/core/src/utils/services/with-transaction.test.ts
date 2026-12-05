import { afterAll, beforeAll, expect, test } from "vitest";
import QueryCountPlugin from "../../libs/db/client/query/count-plugin.js";
import { copy, createTranslationStore } from "../../libs/i18n/index.js";
import getTestConfig from "../test-helpers/get-test-config.js";
import createServiceContext from "./create-service-context.js";
import type { ServiceContext } from "./types.js";
import withTransaction from "./with-transaction.js";

const fixture = getTestConfig();
let context: ServiceContext;
const failure = {
	status: 400,
	message: copy("server:core.errors.default.message"),
};
const insert = async (context: ServiceContext, key: string) => {
	await context.db.kysely
		.insertInto("lucid_collections")
		.values({ key })
		.execute();
};
const exists = async (key: string) =>
	Boolean(
		await context.db.kysely
			.selectFrom("lucid_collections")
			.select("key")
			.where("key", "=", key)
			.executeTakeFirst(),
	);

beforeAll(async () => {
	const config = await fixture.getConfig();
	context = createServiceContext({
		config,
		database: await fixture.getDatabase(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: {},
		}),
	});
	await fixture.migrate();
});
afterAll(() => fixture.destroy());

test("commits a new transaction and returns the operation's data", async () => {
	const result = await withTransaction(context, async (transaction) => {
		expect(transaction.db.isTransaction).toBe(true);
		await insert(transaction, "tx_commit");
		return { error: undefined, data: { key: "tx_commit" } };
	});
	expect(result.data).toEqual({ key: "tx_commit" });
	expect(await exists("tx_commit")).toBe(true);
});

test("rolls back a returned error without throwing it", async () => {
	const result = await withTransaction(context, async (transaction) => {
		await insert(transaction, "tx_return_error");
		return { error: failure, data: undefined };
	});
	expect(result.error).toBe(failure);
	expect(await exists("tx_return_error")).toBe(false);
});

test("rolls back an unexpected exception and rethrows the same error", async () => {
	const error = new Error("Unexpected transaction failure.");
	await expect(
		withTransaction(context, async (transaction) => {
			await insert(transaction, "tx_throw");
			throw error;
		}),
	).rejects.toBe(error);
	expect(await exists("tx_throw")).toBe(false);
});

test("reuses the caller's transaction unless isolation is requested", async () => {
	const result = await withTransaction(context, async (parent) => {
		const child = await withTransaction(parent, async (transaction) => {
			expect(transaction).toBe(parent);
			await insert(transaction, "tx_reused");
			return { error: failure, data: undefined };
		});
		expect(child.error).toBe(failure);
		return { error: undefined, data: undefined };
	});
	expect(result.error).toBeUndefined();
	expect(await exists("tx_reused")).toBe(true);
});

test.each(["returned", "thrown"])(
	"isolates a %s failure while the caller commits its own work",
	async (mode) => {
		const key = `tx_isolated_${mode}`;
		const error = new Error("Unexpected savepoint failure.");
		const result = await withTransaction(context, async (parent) => {
			await insert(parent, `${key}_before`);
			const child = withTransaction(
				parent,
				async (transaction) => {
					await insert(transaction, key);
					if (mode === "thrown") throw error;

					return { error: failure, data: undefined };
				},
				{ isolate: true },
			);
			if (mode === "thrown") {
				await expect(child).rejects.toBe(error);
			} else {
				expect((await child).error).toBe(failure);
			}
			await insert(parent, `${key}_after`);
			return { error: undefined, data: undefined };
		});
		expect(result.error).toBeUndefined();
		expect(await exists(key)).toBe(false);
		expect(await exists(`${key}_before`)).toBe(true);
		expect(await exists(`${key}_after`)).toBe(true);
	},
);

test("an isolated success still rolls back when the caller's transaction fails", async () => {
	const result = await withTransaction(context, async (parent) => {
		const child = await withTransaction(
			parent,
			async (transaction) => {
				await insert(transaction, "tx_child_success");
				return { error: undefined, data: undefined };
			},
			{ isolate: true },
		);
		expect(child.error).toBeUndefined();
		return { error: failure, data: undefined };
	});
	expect(result.error).toBe(failure);
	expect(await exists("tx_child_success")).toBe(false);
});

test("work queued after commit waits for the commit, and is dropped on rollback", async () => {
	const ran: string[] = [];

	await withTransaction(context, async (transaction) => {
		await transaction.db.afterCommit(async () => {
			ran.push("committed");
		});
		expect(ran).toEqual([]);
		return { error: undefined, data: undefined };
	});
	await withTransaction(context, async (transaction) => {
		await transaction.db.afterCommit(async () => {
			ran.push("rolled back");
		});
		return { error: failure, data: undefined };
	});
	await context.db.afterCommit(async () => {
		ran.push("no transaction");
	});

	expect(ran).toEqual(["committed", "no transaction"]);
});

test("work queued by work running after the commit runs too", async () => {
	const ran: string[] = [];

	await withTransaction(context, async (transaction) => {
		await transaction.db.afterCommit(async () => {
			await transaction.db.afterCommit(async () => {
				ran.push("queued after commit");
			});
		});
		return { error: undefined, data: undefined };
	});

	expect(ran).toEqual(["queued after commit"]);
});

test("work queued for a rollback runs only when the transaction rolls back", async () => {
	const ran: string[] = [];

	await withTransaction(context, async (transaction) => {
		transaction.db.afterRollback(async () => {
			ran.push("committed");
		});
		return { error: undefined, data: undefined };
	});
	await withTransaction(context, async (transaction) => {
		transaction.db.afterRollback(async () => {
			ran.push("rolled back");
		});
		return { error: failure, data: undefined };
	});
	context.db.afterRollback(async () => {
		ran.push("no transaction");
	});

	expect(ran).toEqual(["rolled back"]);
});

test("work queued for a rollback runs newest first, undoing in reverse", async () => {
	const ran: string[] = [];

	await withTransaction(context, async (transaction) => {
		for (const step of ["stored", "moved"]) {
			transaction.db.afterRollback(async () => {
				ran.push(`undo ${step}`);
			});
		}
		return { error: failure, data: undefined };
	});

	expect(ran).toEqual(["undo moved", "undo stored"]);
});

test("queued work that fails doesn't stop the work queued with it", async () => {
	const ran: string[] = [];
	const failing = async () => {
		throw new Error("Queued work failed");
	};

	await withTransaction(context, async (transaction) => {
		await transaction.db.afterCommit(failing);
		await transaction.db.afterCommit(async () => {
			ran.push("after commit");
		});
		return { error: undefined, data: undefined };
	});
	await withTransaction(context, async (transaction) => {
		transaction.db.afterRollback(async () => {
			ran.push("after rollback");
		});
		//* queued last, so it runs first
		transaction.db.afterRollback(failing);
		return { error: failure, data: undefined };
	});

	expect(ran).toEqual(["after commit", "after rollback"]);
});

test.each(["committed", "rolled back"])(
	"a kept savepoint's work queued after it returns still runs when the caller's transaction is %s",
	async (outcome) => {
		const ran: string[] = [];
		let kept: ServiceContext | undefined;

		await withTransaction(context, async (parent) => {
			await withTransaction(
				parent,
				async (transaction) => {
					kept = transaction;
					return { error: undefined, data: undefined };
				},
				{ isolate: true, ownCallbacks: true },
			);
			await kept?.db.afterCommit(async () => {
				ran.push("committed");
			});
			kept?.db.afterRollback(async () => {
				ran.push("rolled back");
			});
			return outcome === "committed"
				? { error: undefined, data: undefined }
				: { error: failure, data: undefined };
		});

		expect(ran).toEqual([outcome]);
	},
);

test.each(["committed", "rolled back"])(
	"work queued on a plugin copy of a transaction's client runs when the transaction is %s",
	async (outcome) => {
		const ran: string[] = [];

		await withTransaction(context, async (transaction) => {
			const counted = transaction.db.withPlugin(new QueryCountPlugin());
			await counted.afterCommit(async () => {
				ran.push("committed");
			});
			counted.afterRollback(async () => {
				ran.push("rolled back");
			});
			return outcome === "committed"
				? { error: undefined, data: undefined }
				: { error: failure, data: undefined };
		});

		expect(ran).toEqual([outcome]);
	},
);
