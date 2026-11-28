import { expect, test, vi } from "vitest";
import type { LucidConfig } from "../../types/config.js";
import type { CaptchaAdapterInstance } from "../captcha/types.js";
import type DatabaseAdapter from "../db/adapter-base.js";
import { passthroughEmailAdapterInstance } from "../email/adapters/passthrough.js";
import { getInitializedEmailAdapter } from "../email/lifecycle.js";
import passthroughKVAdapter from "../kv/adapters/passthrough.js";
import passthroughMediaDeliveryAdapter from "../media-delivery/adapters/passthrough.js";
import type { MediaStorageAdapterInstance } from "../media-storage/types.js";
import type { QueueAdapterInstance } from "../queue/types.js";
import mergeConfig from "./merge-config.js";
import processConfig from "./process-config.js";

const unusedStorageOperation = async () => {
	throw new Error("Storage is not used during config merging");
};
const storage: MediaStorageAdapterInstance = {
	type: "media-storage-adapter",
	key: "test",
	createUploadSession: unusedStorageOperation,
	getDownloadUrl: unusedStorageOperation,
	getMeta: unusedStorageOperation,
	stream: unusedStorageOperation,
	upload: unusedStorageOperation,
	delete: unusedStorageOperation,
	deleteMultiple: unusedStorageOperation,
};

test("replaces each exclusive provider as a whole instance while merging its options", () => {
	const lifecycle = { init: vi.fn(async () => {}) };
	const queue: QueueAdapterInstance = {
		type: "queue-adapter",
		key: "test",
		support: { delayedDelivery: false },
		publish: async () => ({ error: undefined, data: undefined }),
	};
	const captcha: CaptchaAdapterInstance = {
		type: "captcha-adapter",
		key: "test",
		verify: async () => ({ success: true }),
	};
	const project = {
		media: {
			storageAdapters: [storage],
			deliveryAdapter: passthroughMediaDeliveryAdapter(),
			limits: { uploadBytes: 20 },
		},
		email: {
			adapter: { ...passthroughEmailAdapterInstance },
			from: { email: "project@example.com" },
		},
		kv: { adapter: passthroughKVAdapter() },
		queue: { adapter: queue },
		captcha: { adapter: captcha, forms: { login: false } },
	} satisfies Partial<LucidConfig>;
	const defaults = {
		media: {
			storageAdapters: [
				{
					...storage,
					lifecycle,
					completeUploadSession: unusedStorageOperation,
				},
			],
			deliveryAdapter: { ...passthroughMediaDeliveryAdapter(), lifecycle },
			limits: { storageBytes: 100, uploadBytes: 10 },
		},
		email: {
			adapter: { ...passthroughEmailAdapterInstance, lifecycle },
			from: { name: "Default name" },
		},
		kv: { adapter: { ...passthroughKVAdapter(), lifecycle } },
		queue: { adapter: { ...queue, lifecycle } },
		captcha: { adapter: { ...captcha, lifecycle }, forms: { setup: false } },
	} satisfies Partial<LucidConfig>;
	const merged = mergeConfig(project, defaults);
	const selected = [
		merged.media?.storageAdapters?.[0],
		merged.media?.deliveryAdapter,
		merged.email?.adapter,
		merged.kv?.adapter,
		merged.queue?.adapter,
		merged.captcha?.adapter,
	];
	const authored = [
		project.media.storageAdapters[0],
		project.media.deliveryAdapter,
		project.email.adapter,
		project.kv.adapter,
		project.queue.adapter,
		project.captcha.adapter,
	];
	for (const [index, adapter] of selected.entries()) {
		expect(adapter).toBe(authored[index]);
		expect(adapter).not.toHaveProperty("lifecycle");
	}
	expect(merged.media?.storageAdapters).toHaveLength(1);
	expect(merged.media?.storageAdapters?.[0]).not.toHaveProperty(
		"completeUploadSession",
	);
	expect(merged.media?.limits).toEqual({ storageBytes: 100, uploadBytes: 20 });
	expect(merged.email?.from).toEqual({
		name: "Default name",
		email: "project@example.com",
	});
	expect(merged.captcha?.forms).toEqual({ login: false, setup: false });
	expect(defaults.media.storageAdapters[0]?.lifecycle).toBe(lifecycle);
	expect(mergeConfig({}, defaults).media?.storageAdapters).toBe(
		defaults.media.storageAdapters,
	);
});

test("keeps opaque provider state without traversing its object graph", () => {
	const adapter = {
		...passthroughEmailAdapterInstance,
		state: new Map<string, unknown>(),
	};
	adapter.state.set("self", adapter);
	const merged = mergeConfig({ email: { adapter } }, {});
	expect(merged.email?.adapter).toBe(adapter);
	expect(adapter.state.get("self")).toBe(adapter);
});

test("does not initialize a plugin default lifecycle for an explicit project email adapter", async () => {
	const init = vi.fn(async () => {});
	const projectAdapter = { ...passthroughEmailAdapterInstance, key: "project" };
	const processed = await processConfig(
		{
			url: "http://localhost:6543",
			secrets: "a".repeat(64),
			email: { adapter: projectAdapter },
			plugins: [
				{
					key: "email-default",
					defaults: {
						email: {
							adapter: {
								...passthroughEmailAdapterInstance,
								key: "plugin",
								lifecycle: { init },
							},
						},
					},
				},
			],
		},
		{
			resolvedDb: {
				adapter: "test",
				connect: vi.fn(),
			} as unknown as DatabaseAdapter,
			skipValidation: true,
		},
	);
	expect(processed.email.adapter).toBe(projectAdapter);
	const initialized = await getInitializedEmailAdapter(processed);
	expect(initialized).toBe(projectAdapter);
	expect(init).not.toHaveBeenCalled();
});

test("adds each plugin's storage adapters in turn, and a project list replaces them", () => {
	const video = { ...storage, key: "video", types: ["video"] as const };
	const files = { ...storage, key: "files" };

	const fromPlugins = mergeConfig(
		{ media: { storageAdapters: [video] } },
		mergeConfig({}, { media: { storageAdapters: [files] } }),
		{ appendStorageAdapters: true },
	);
	expect(fromPlugins.media?.storageAdapters).toEqual([files, video]);

	const fromProject = mergeConfig(
		{ media: { storageAdapters: [video] } },
		fromPlugins,
	);
	expect(fromProject.media?.storageAdapters).toEqual([video]);
});
