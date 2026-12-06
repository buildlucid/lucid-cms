import { afterAll, beforeAll, expect, test, vi } from "vitest";
import createServiceContext from "../../utils/services/create-service-context.js";
import type { ServiceContext } from "../../utils/services/types.js";
import withTransaction from "../../utils/services/with-transaction.js";
import getTestConfig from "../../utils/test-helpers/get-test-config.js";
import { copy, createTranslationStore } from "../i18n/index.js";
import logger from "../logger/index.js";
import purgeSharedCache from "./purge-shared-cache.js";
import type { AdapterRuntimeContext, SharedCache } from "./types.js";

const fixture = getTestConfig();
const purge = vi.fn<SharedCache["purge"]>();
let context: ServiceContext;

beforeAll(async () => {
	const runtimeContext: AdapterRuntimeContext = {
		runtime: "test",
		host: "lucid",
		compiled: false,
		getConnectionInfo: () => ({}),
		buildModule: null,
		sharedCache: { headers: () => ({}), purge },
	};
	context = createServiceContext({
		config: await fixture.getConfig(),
		database: await fixture.getDatabase(),
		translationStore: createTranslationStore({
			defaultLocale: "en",
			bundles: {},
		}),
		runtimeContext,
	});
});
afterAll(() => fixture.destroy());

test("purges a transaction's tags together once it commits, and none when it rolls back", async () => {
	await withTransaction(context, async (transaction) => {
		await purgeSharedCache(transaction, ["content-media"]);
		await purgeSharedCache(transaction, ["content-media", "pages"]);
		expect(purge).not.toHaveBeenCalled();
		return { error: undefined, data: undefined };
	});
	await withTransaction(context, async (transaction) => {
		await purgeSharedCache(transaction, ["rolled-back"]);
		return {
			error: {
				status: 400,
				message: copy("server:core.errors.default.message"),
			},
			data: undefined,
		};
	});

	expect(purge).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
		tags: ["content-media", "pages"],
	});
});

test("logs a purge the cache refuses without failing the change", async () => {
	purge.mockRejectedValueOnce(new Error("Rate limited"));
	const logged = vi.spyOn(logger, "error").mockImplementation(() => {});

	await expect(
		purgeSharedCache(context, ["content-media"]),
	).resolves.toBeUndefined();
	expect(logged).toHaveBeenCalledWith(
		expect.objectContaining({ data: { tags: ["content-media"] } }),
	);
});

test("purges the broader tag instead once a transaction passes the limit, or purges it itself", async () => {
	purge.mockClear();
	await withTransaction(context, async (transaction) => {
		for (const id of [1, 2, 3]) {
			await purgeSharedCache(transaction, [`media-${id}`], {
				coveredBy: "media",
				limit: 2,
			});
		}
		return { error: undefined, data: undefined };
	});
	await withTransaction(context, async (transaction) => {
		await purgeSharedCache(transaction, ["media-1"], {
			coveredBy: "media",
			limit: 2,
		});
		await purgeSharedCache(transaction, ["media"]);
		return { error: undefined, data: undefined };
	});

	expect(purge.mock.calls.map(([, params]) => params.tags)).toEqual([
		["media"],
		["media"],
	]);
});
