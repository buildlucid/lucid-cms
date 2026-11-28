import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	claimUploadSession: vi.fn(),
	deleteAwaitingSync: vi.fn(),
	createAwaitingSync: vi.fn(),
}));

vi.mock("../../libs/repositories/index.js", () => ({
	MediaUploadSessionsRepository: class {
		updateSingle = mocks.claimUploadSession;
	},
	MediaAwaitingSyncRepository: class {
		deleteSingle = mocks.deleteAwaitingSync;
		createSingle = mocks.createAwaitingSync;
	},
}));

import completeUploadSession from "./complete-upload-session.js";

describe("complete upload session", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	it("verifies HTTP uploads and moves them into the awaiting-sync flow", async () => {
		mocks.claimUploadSession.mockResolvedValueOnce({
			error: undefined,
			data: {
				session_id: "session-id",
				key: "example.png",
				adapter_key: "file-system",
				adapter_upload_id: null,
				protocol: "http",
				status: "active",
				file_size: 10,
			},
		});
		mocks.deleteAwaitingSync.mockResolvedValueOnce({
			error: undefined,
			data: undefined,
		});
		mocks.createAwaitingSync.mockResolvedValueOnce({
			error: undefined,
			data: { key: "example.png" },
		});
		const getMeta = vi.fn().mockResolvedValueOnce({
			error: undefined,
			data: {
				size: 10,
				mimeType: "image/png",
				etag: "etag",
				status: "ready",
			},
		});

		const response = await completeUploadSession(
			{
				db: {},
				mediaStorage: [
					{
						key: "file-system",
						getMeta,
					},
				],
			} as never,
			{ sessionId: "session-id", userId: 1 },
		);

		expect(response).toMatchObject({
			error: undefined,
			data: { key: "example.png" },
		});
		expect(getMeta).toHaveBeenCalledWith(expect.anything(), {
			key: "example.png",
		});
		expect(mocks.createAwaitingSync).toHaveBeenCalled();
		//* the session is claimed from active to completed before the provider is asked
		expect(mocks.claimUploadSession).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ status: "completed" }),
				where: expect.arrayContaining([
					{ key: "status", operator: "=", value: "active" },
				]),
			}),
		);
	});

	it("accepts a multipart upload the provider already finished on an earlier attempt", async () => {
		mocks.claimUploadSession.mockResolvedValueOnce({
			error: undefined,
			data: {
				session_id: "session-id",
				key: "example.mp4",
				adapter_key: "s3",
				adapter_upload_id: "upload-id",
				protocol: "multipart-parts",
				status: "active",
				file_size: 10,
			},
		});
		mocks.deleteAwaitingSync.mockResolvedValueOnce({
			error: undefined,
			data: undefined,
		});
		mocks.createAwaitingSync.mockResolvedValueOnce({
			error: undefined,
			data: { key: "example.mp4" },
		});
		const finished = {
			error: undefined,
			data: { size: 10, mimeType: "video/mp4", etag: "etag", status: "ready" },
		};
		const getMeta = vi.fn().mockResolvedValue(finished);
		const completeStorageSession = vi.fn().mockResolvedValueOnce({
			error: { status: 404, message: "No such upload" },
			data: undefined,
		});

		const response = await completeUploadSession(
			{
				db: {},
				mediaStorage: [
					{
						key: "s3",
						getMeta,
						completeUploadSession: completeStorageSession,
						getUploadPartUrls: vi.fn(),
						listUploadParts: vi.fn(),
					},
				],
			} as never,
			{
				sessionId: "session-id",
				userId: 1,
				parts: [{ partNumber: 1, etag: "part-etag" }],
			},
		);

		expect(response).toMatchObject({
			error: undefined,
			data: { key: "example.mp4" },
		});
		expect(mocks.createAwaitingSync).toHaveBeenCalled();
	});

	it("refuses sessions whose storage adapter is no longer configured", async () => {
		mocks.claimUploadSession.mockResolvedValueOnce({
			error: undefined,
			data: {
				session_id: "session-id",
				key: "example.png",
				adapter_key: "previous-storage",
				adapter_upload_id: null,
				protocol: "http",
				status: "active",
			},
		});
		const getMeta = vi.fn();

		const response = await completeUploadSession(
			{
				db: {},
				mediaStorage: [{ key: "current-storage", getMeta }],
			} as never,
			{ sessionId: "session-id", userId: 1 },
		);

		expect(response.error?.status).toBe(500);
		expect(getMeta).not.toHaveBeenCalled();
	});
});
