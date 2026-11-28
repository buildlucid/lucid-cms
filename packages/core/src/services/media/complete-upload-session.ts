import { copy } from "../../libs/i18n/index.js";
import { hasMultipartUploadSessions } from "../../libs/media-storage/resumable-upload-sessions.js";
import {
	MediaAwaitingSyncRepository,
	MediaUploadSessionsRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkHasMediaStorage from "./checks/check-has-media-storage.js";

const completeUploadSession: ServiceFn<
	[
		{
			sessionId: string;
			/** Only the user who started a session can continue it. */
			userId: number;
			parts?: Array<{
				partNumber: number;
				etag: string;
				size?: number;
			}>;
		},
	],
	{
		key: string;
	}
> = async (context, data) => {
	const MediaUploadSessions = new MediaUploadSessionsRepository(context.db);
	const MediaAwaitingSync = new MediaAwaitingSyncRepository(context.db);

	//* claiming the active session first makes a second completion, or an abort, wait and then find nothing
	const sessionRes = await MediaUploadSessions.updateSingle({
		data: {
			status: "completed",
			updated_at: new Date().toISOString(),
		},
		returning: [
			"session_id",
			"key",
			"adapter_key",
			"adapter_upload_id",
			"public",
			"protocol",
			"status",
			"file_size",
		],
		where: [
			{ key: "session_id", operator: "=", value: data.sessionId },
			{ key: "status", operator: "=", value: "active" },
			//* a provider refuses an expired session's signed requests
			{ key: "expires_at", operator: ">", value: new Date().toISOString() },
			{ key: "created_by", operator: "=", value: data.userId },
		],
		validation: {
			enabled: true,
			defaultError: {
				status: 404,
			},
		},
	});
	if (sessionRes.error) return sessionRes;

	const storageRes = await checkHasMediaStorage(context, {
		adapterKey: sessionRes.data.adapter_key,
	});
	if (storageRes.error) return storageRes;
	const storage = storageRes.data;
	if (sessionRes.data.protocol === "multipart-parts") {
		if (!hasMultipartUploadSessions(storage)) {
			return {
				error: {
					type: "basic",
					status: 400,
					message: copy(
						"server:core.media.upload.sessions.resumable.not.supported",
					),
				},
				data: undefined,
			};
		}
		if (!sessionRes.data.adapter_upload_id) {
			return {
				error: {
					type: "basic",
					status: 400,
					message: copy(
						"server:core.media.upload.sessions.missing.adapter.upload.id",
					),
				},
				data: undefined,
			};
		}
		if (!data.parts?.length) {
			return {
				error: {
					type: "basic",
					status: 400,
					message: copy(
						"server:core.media.upload.sessions.parts.not.reconciled",
					),
				},
				data: undefined,
			};
		}

		const completeRes = await storage.completeUploadSession(context, {
			protocol: "multipart-parts",
			key: sessionRes.data.key,
			uploadId: sessionRes.data.adapter_upload_id,
			parts: data.parts,
		});
		//* a retry after the provider already joined the parts finds the finished file instead
		if (completeRes.error) {
			const finishedRes = await storage.getMeta(context, {
				key: sessionRes.data.key,
			});
			if (
				finishedRes.error ||
				finishedRes.data.size !== sessionRes.data.file_size
			) {
				return completeRes;
			}
		}
	} else if (storage.completeUploadSession) {
		const completeRes = await storage.completeUploadSession(
			context,
			sessionRes.data.protocol === "http"
				? {
						protocol: "http",
						key: sessionRes.data.key,
					}
				: {
						protocol: "tus",
						key: sessionRes.data.key,
						uploadId: sessionRes.data.adapter_upload_id ?? undefined,
					},
		);
		if (completeRes.error) return completeRes;
	}

	const metaRes = await storage.getMeta(context, {
		key: sessionRes.data.key,
	});
	if (metaRes.error) return metaRes;

	//* the session's size was checked against the limit, so a different file isn't taken
	if (metaRes.data.size !== sessionRes.data.file_size) {
		await storage.delete(context, { key: sessionRes.data.key });
		return {
			error: {
				type: "basic",
				status: 400,
				message: copy("server:core.media.upload.size.mismatch"),
			},
			data: undefined,
		};
	}

	await MediaAwaitingSync.deleteSingle({
		where: [
			{ key: "key", operator: "=", value: sessionRes.data.key },
			{ key: "adapter_key", operator: "=", value: storage.key },
		],
	});

	const awaitingSyncRes = await MediaAwaitingSync.createSingle({
		data: {
			key: sessionRes.data.key,
			adapter_key: storage.key,
			public: sessionRes.data.public,
			timestamp: new Date().toISOString(),
		},
		returning: ["key"],
		validation: {
			enabled: true,
		},
	});
	if (awaitingSyncRes.error) return awaitingSyncRes;

	return {
		error: undefined,
		data: {
			key: sessionRes.data.key,
		},
	};
};

export default completeUploadSession;
