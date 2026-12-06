import { afterAll, beforeAll, expect, test } from "vitest";
import createLucidDatabase from "../../libs/db/create-lucid-database.js";
import executeHooks from "../../libs/hooks/execute-hooks.js";
import { createTranslationStore } from "../../libs/i18n/index.js";
import passthroughKvAdapter from "../../libs/kv/adapters/passthrough.js";
import inlineQueueAdapter from "../../libs/queue/adapters/inline.js";
import { LucidError } from "../errors/index.js";
import getTestConfig from "../test-helpers/get-test-config.js";
import createServiceContext from "./create-service-context.js";
import serviceWrapper from "./service-wrapper.js";
import type { ServiceFn, ServiceResponse } from "./types.js";
import mergeServiceError from "./utils/merge-errors.js";

const CONSTANTS = {
	error: {
		level1: mergeServiceError({
			type: "basic",
			status: 500,
			name: "Example Error - Level 1",
		}),
		level2: mergeServiceError({
			type: "basic",
			status: 500,
			name: "Example Error - Level 2",
		}),
	},
};

// -----------------------------------------------
// Setup and Teardown
const testConfig = getTestConfig();

beforeAll(async () => {
	await testConfig.migrate();
});

afterAll(async () => {
	await testConfig.destroy();
});

// -----------------------------------------------
// Tests

test("basic - one level deep service wrapper success and error", async () => {
	const config = await testConfig.getConfig();
	const database = await testConfig.getDatabase();
	const lucidDatabase = createLucidDatabase({
		client: database.client,
		adapter: config.db,
		collections: config.collections,
	});

	// Setup
	const testService: ServiceFn<
		[
			{
				data: Record<string, string>;
				returnError: boolean;
			},
		],
		Record<string, string>
	> = async (_, data) => {
		await new Promise((resolve) => setTimeout(resolve, 50));

		if (data.returnError) {
			return {
				error: CONSTANTS.error.level1,
				data: undefined,
			};
		}
		return {
			error: undefined,
			data: data.data,
		};
	};

	const queueAdapter = inlineQueueAdapter();
	const kvAdapter = passthroughKvAdapter();

	// Execute
	const [success, error] = await Promise.all([
		serviceWrapper(testService, {
			transaction: false,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				data: {
					test: "test",
				},
				returnError: false,
			},
		),
		serviceWrapper(testService, {
			transaction: false,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				data: {
					test: "test",
				},
				returnError: true,
			},
		),
	]);

	expect(success.data).toBeDefined();
	expect(error.error).toEqual(CONSTANTS.error.level1);
});

test("basic - two level deep service wrapper success and error", async () => {
	//* requires service to handle returning errors

	const config = await testConfig.getConfig();
	const database = await testConfig.getDatabase();
	const lucidDatabase = createLucidDatabase({
		client: database.client,
		adapter: config.db,
		collections: config.collections,
	});

	// Setup
	const testServiceOne: ServiceFn<
		[
			{
				data: Record<string, string>;
				returnError: boolean;
			},
		],
		Record<string, string>
	> = async (service, data) => {
		await new Promise((resolve) => setTimeout(resolve, 50));

		const serviceTwo = await testServiceTwo(service, data);
		if (serviceTwo.error) return serviceTwo;

		if (data.returnError) {
			return {
				error: CONSTANTS.error.level1,
				data: undefined,
			};
		}
		return {
			error: undefined,
			data: data.data,
		};
	};
	const testServiceTwo: ServiceFn<
		[
			{
				data: Record<string, string>;
				returnError: boolean;
			},
		],
		Record<string, string>
	> = async (_, data): ServiceResponse<Record<string, string>> => {
		await new Promise((resolve) => setTimeout(resolve, 50));

		if (data.returnError) {
			return {
				error: CONSTANTS.error.level2,
				data: undefined,
			};
		}
		return {
			error: undefined,
			data: data.data,
		};
	};

	const queueAdapter = inlineQueueAdapter();
	const kvAdapter = passthroughKvAdapter();

	// Execute
	const [success, error] = await Promise.all([
		serviceWrapper(testServiceOne, {
			transaction: false,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				data: {
					test: "test",
				},
				returnError: false,
			},
		),
		serviceWrapper(testServiceOne, {
			transaction: false,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				data: {
					test: "test",
				},
				returnError: true,
			},
		),
	]);

	expect(success.data).toBeDefined();
	expect(error.error).toEqual(CONSTANTS.error.level2);
});

test("transaction - one level deep service wrapper success and error", async () => {
	const config = await testConfig.getConfig();
	const database = await testConfig.getDatabase();
	const lucidDatabase = createLucidDatabase({
		client: database.client,
		adapter: config.db,
		collections: config.collections,
	});
	const successCollectionKey = "transaction_test_success_1";
	const errorCollectionKey = "transaction_test_error_1";

	// Setup
	const createCollection: ServiceFn<
		[
			{
				collectionKey: string;
				returnError: boolean;
			},
		],
		{ key: string }
	> = async (service, data) => {
		const documentRes = await service.db.kysely
			.insertInto("lucid_collections")
			.values({
				key: data.collectionKey,
			})
			.returning("key")
			.executeTakeFirst();

		if (data.returnError) {
			return {
				error: CONSTANTS.error.level1,
				data: undefined,
			};
		}

		if (documentRes === undefined)
			return {
				error: CONSTANTS.error.level1,
				data: undefined,
			};

		return {
			error: undefined,
			data: documentRes,
		};
	};

	const queueAdapter = inlineQueueAdapter();
	const kvAdapter = passthroughKvAdapter();

	// Execute
	const [success, error] = await Promise.all([
		serviceWrapper(createCollection, {
			transaction: true,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				collectionKey: successCollectionKey,
				returnError: false,
			},
		),
		serviceWrapper(createCollection, {
			transaction: true,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				collectionKey: errorCollectionKey,
				returnError: true, // toggle to verify transaction rollback is working
			},
		),
	]);

	expect(success.data).toBeDefined();
	expect(error.error).toEqual(CONSTANTS.error.level1);
	expect(
		await database.client
			.selectFrom("lucid_collections")
			.select("key")
			.where("key", "=", errorCollectionKey)
			.executeTakeFirst(),
	).toBeUndefined();
});

test("transaction - two level deep service wrapper success and error", async () => {
	const config = await testConfig.getConfig();
	const database = await testConfig.getDatabase();
	const lucidDatabase = createLucidDatabase({
		client: database.client,
		adapter: config.db,
		collections: config.collections,
	});
	const successCollectionKey = "transaction_test_success_2";
	const successCollectionKeyLevel2 = "transaction_test_success_2_level2";
	const errorCollectionKey = "transaction_test_error_2";
	const errorCollectionKeyLevel2 = "transaction_test_error_2_level2";

	// Setup
	const createCollectionWithDepth: ServiceFn<
		[
			{
				collectionKey: string;
				returnError: boolean;
				levelTwo: {
					call: boolean;
					returnError: boolean;
					collectionKey: string;
				};
			},
		],
		{ key: string }
	> = async (service, data) => {
		const documentRes = await service.db.kysely
			.insertInto("lucid_collections")
			.values({
				key: data.collectionKey,
			})
			.returning("key")
			.executeTakeFirst();

		if (data.returnError) {
			return {
				error: data.levelTwo.call
					? CONSTANTS.error.level1
					: CONSTANTS.error.level2,
				data: undefined,
			};
		}

		if (documentRes === undefined)
			return {
				error: data.levelTwo.call
					? CONSTANTS.error.level1
					: CONSTANTS.error.level2,
				data: undefined,
			};

		if (data.levelTwo.call) {
			return await createCollectionWithDepth(service, {
				collectionKey: data.levelTwo.collectionKey,
				returnError: data.levelTwo.returnError,
				levelTwo: {
					...data.levelTwo,
					call: false,
				},
			});
		}

		return {
			error: undefined,
			data: documentRes,
		};
	};

	const queueAdapter = inlineQueueAdapter();
	const kvAdapter = passthroughKvAdapter();

	// Execute
	const [success, error] = await Promise.all([
		serviceWrapper(createCollectionWithDepth, {
			transaction: true,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				collectionKey: successCollectionKey,
				returnError: false,
				levelTwo: {
					call: true,
					returnError: false,
					collectionKey: successCollectionKeyLevel2,
				},
			},
		),
		serviceWrapper(createCollectionWithDepth, {
			transaction: true,
		})(
			{
				db: lucidDatabase,
				config: config,
				queue: queueAdapter,
				kv: kvAdapter,
				env: null,
				request: { url: "https://test.com" },
			},
			{
				collectionKey: errorCollectionKey,
				returnError: false,
				levelTwo: {
					call: true,
					returnError: true, // toggle to verify transaction rollback is working from level two
					collectionKey: errorCollectionKeyLevel2,
				},
			},
		),
	]);

	expect(success.data).toBeDefined();
	expect(error.error).toEqual(CONSTANTS.error.level2);

	const [successDocuments, errorDocuments] = await Promise.all([
		database.client
			.selectFrom("lucid_collections")
			.select("key")
			.where("key", "in", [successCollectionKey, successCollectionKeyLevel2])
			.execute(),
		database.client
			.selectFrom("lucid_collections")
			.select("key")
			.where("key", "in", [errorCollectionKey, errorCollectionKeyLevel2])
			.execute(),
	]);

	expect(successDocuments.length).toBe(2);
	expect(errorDocuments.length).toBe(0);
});

test("transaction - a hook that throws a LucidError rolls back and keeps its details", async () => {
	const config = await testConfig.getConfig();
	const database = await testConfig.getDatabase();
	const collectionKey = "transaction-test-hook-throw";
	const context = createServiceContext({
		config: {
			...config,
			hooks: [
				{
					service: "media",
					event: "afterRestore",
					handler: async () => {
						throw new LucidError({ status: 409, message: "Not allowed" });
					},
				},
			],
		},
		database,
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: {},
		}),
	});

	const createThenRunHooks: ServiceFn<[], undefined> = async (service) => {
		await service.db.kysely
			.insertInto("lucid_collections")
			.values({ key: collectionKey })
			.execute();

		return executeHooks(
			service,
			{ service: "media", event: "afterRestore", config: service.config },
			{ meta: { actor: { type: "system" } }, data: { ids: [1] } },
		);
	};

	const result = await serviceWrapper(createThenRunHooks, {
		transaction: true,
	})(context);

	expect(result.error?.status).toBe(409);
	expect(context.translate(result.error?.message)).toBe("Not allowed");
	expect(
		await database.client
			.selectFrom("lucid_collections")
			.select("key")
			.where("key", "=", collectionKey)
			.executeTakeFirst(),
	).toBeUndefined();
});
