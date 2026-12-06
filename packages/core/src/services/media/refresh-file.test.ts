import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	selectSingle: vi.fn(),
	updateSingle: vi.fn(),
	getMeta: vi.fn(),
	notifyChange: vi.fn(),
	sendNotification: vi.fn(),
}));

vi.mock("../../libs/repositories/index.js", () => ({
	MediaRepository: class {
		selectSingle = mocks.selectSingle;
		updateSingle = mocks.updateSingle;
		lockForUpdate = async () => ({ error: undefined, data: undefined });
	},
}));
vi.mock("./checks/check-has-media-storage.js", () => ({
	default: async () => ({
		error: undefined,
		data: { key: "video", getMeta: mocks.getMeta },
	}),
}));
vi.mock("./notify-change.js", () => ({ default: mocks.notifyChange }));
vi.mock("../notifications/send.js", () => ({
	default: mocks.sendNotification,
}));

import refreshFile from "./refresh-file.js";

const hoursAgo = (hours: number) =>
	new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

/** The row the refresh finds, then reads again under its lock. */
const row = (data: { status: string; storedAt: string } | undefined) => {
	mocks.selectSingle
		.mockResolvedValueOnce({ error: undefined, data: { id: 1 } })
		.mockResolvedValueOnce({
			error: undefined,
			data: data && {
				id: 1,
				parent_media_id: null,
				status: data.status,
				e_tag: null,
				width: 1920,
				height: null,
				duration: null,
				storage_adapter_data: null,
				file_name: "clip.mp4",
				stored_at: data.storedAt,
				stored_by: 7,
			},
		});
};
const meta = (status: string) =>
	mocks.getMeta.mockResolvedValueOnce({
		error: undefined,
		data: { size: 1, mimeType: null, etag: null, status, width: 1920 },
	});
const refresh = () =>
	refreshFile({} as never, {
		adapterKey: "video",
		key: "video-id",
		actor: { type: "system" },
	});

beforeEach(() => {
	vi.resetAllMocks();
	mocks.updateSingle.mockResolvedValue({ error: undefined, data: { id: 1 } });
	mocks.notifyChange.mockResolvedValue({ error: undefined, data: undefined });
	mocks.sendNotification.mockResolvedValue({ error: undefined, data: {} });
});

describe("refreshing a stored file", () => {
	test("saves dimensions a provider adds while the file is still processing", async () => {
		row({ status: "processing", storedAt: hoursAgo(1) });
		mocks.getMeta.mockResolvedValueOnce({
			error: undefined,
			data: { size: 1, status: "processing", height: 1080 },
		});

		await refresh();
		expect(mocks.updateSingle.mock.calls[0]?.[0].data).toMatchObject({
			status: "processing",
			height: 1080,
		});
	});

	test("saves a finished file and tells what uses it", async () => {
		row({ status: "processing", storedAt: hoursAgo(1) });
		meta("ready");

		expect((await refresh()).data).toEqual({ id: 1, status: "ready" });
		expect(mocks.updateSingle.mock.calls[0]?.[0].data).toMatchObject({
			status: "ready",
			width: 1920,
		});
		expect(mocks.notifyChange).toHaveBeenCalledOnce();
		expect(mocks.sendNotification).not.toHaveBeenCalled();
	});

	test("leaves a file that's still processing untouched", async () => {
		row({ status: "processing", storedAt: hoursAgo(1) });
		meta("processing");

		expect((await refresh()).data?.status).toBe("processing");
		expect(mocks.updateSingle).not.toHaveBeenCalled();
	});

	test("fails a file past the time limit, tells whoever stored it once, and keeps it failed", async () => {
		row({ status: "processing", storedAt: hoursAgo(25) });
		meta("processing");

		expect((await refresh()).data?.status).toBe("failed");
		expect(mocks.sendNotification).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ key: "1:video-id", recipients: [7] }),
		);

		row({ status: "failed", storedAt: hoursAgo(26) });
		meta("processing");
		expect((await refresh()).data?.status).toBe("failed");
		expect(mocks.updateSingle).toHaveBeenCalledOnce();
		expect(mocks.sendNotification).toHaveBeenCalledOnce();
	});

	test("fails a file its provider no longer has, and keeps retrying other errors", async () => {
		row({ status: "processing", storedAt: hoursAgo(1) });
		mocks.getMeta.mockResolvedValueOnce({
			error: { status: 404 },
			data: undefined,
		});
		expect((await refresh()).data?.status).toBe("failed");

		row({ status: "processing", storedAt: hoursAgo(1) });
		mocks.getMeta.mockResolvedValueOnce({
			error: { status: 503 },
			data: undefined,
		});
		expect((await refresh()).error?.status).toBe(503);
	});

	test("keeps an older ready file through a provider error", async () => {
		row({ status: "ready", storedAt: hoursAgo(48) });
		mocks.getMeta.mockResolvedValueOnce({
			error: { status: 503 },
			data: undefined,
		});

		expect((await refresh()).error?.status).toBe(503);
		expect(mocks.updateSingle).not.toHaveBeenCalled();
	});

	test("skips a file replaced while the refresh waited for its lock", async () => {
		row(undefined);

		expect((await refresh()).data).toBeNull();
		expect(mocks.getMeta).not.toHaveBeenCalled();
	});
});
