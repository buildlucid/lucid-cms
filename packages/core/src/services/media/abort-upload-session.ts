import { copy } from "../../libs/i18n/index.js";
import type { MediaStorageAdapterAbortUploadSessionParams } from "../../libs/media-storage/types.js";
import {
	MediaAwaitingSyncRepository,
	MediaUploadSessionsRepository,
} from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkHasMediaStorage from "./checks/check-has-media-storage.js";

const abortUploadSession: ServiceFn<
	[
		{
			sessionId: string;
			/** Only the user who started a session can abort it. Null is maintenance, which aborts any expired session. */
			userId: number | null;
		},
	],
	undefined
> = async (context, data) => {
	const MediaUploadSessions = new MediaUploadSessionsRepository(context.db);
	const MediaAwaitingSync = new MediaAwaitingSyncRepository(context.db);

	//* claiming an active session first leaves a completed upload, or one completing now, its file
	const sessionRes = await MediaUploadSessions.deleteSingle({
		returning: [
			"session_id",
			"key",
			"adapter_key",
			"adapter_upload_id",
			"protocol",
			"status",
		],
		where: [
			{ key: "session_id", operator: "=", value: data.sessionId },
			{ key: "status", operator: "=", value: "active" },
			{
				key: "created_by",
				operator: "=",
				value: data.userId,
				condition: data.userId !== null,
			},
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

	if (storage.abortUploadSession) {
		const adapterUploadId = sessionRes.data.adapter_upload_id;
		let abortParams: MediaStorageAdapterAbortUploadSessionParams;
		if (sessionRes.data.protocol === "multipart-parts") {
			if (!adapterUploadId) {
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
			abortParams = {
				protocol: "multipart-parts",
				key: sessionRes.data.key,
				uploadId: adapterUploadId,
			};
		} else if (sessionRes.data.protocol === "tus") {
			abortParams = {
				protocol: "tus",
				key: sessionRes.data.key,
				uploadId: adapterUploadId ?? undefined,
			};
		} else {
			abortParams = { protocol: "http", key: sessionRes.data.key };
		}
		const abortRes = await storage.abortUploadSession(context, abortParams);
		if (abortRes.error) return abortRes;
	}

	const [deleteAwaitingRes, deleteMediaRes] = await Promise.all([
		MediaAwaitingSync.deleteSingle({
			where: [
				{ key: "key", operator: "=", value: sessionRes.data.key },
				{ key: "adapter_key", operator: "=", value: storage.key },
			],
		}),
		storage.delete(context, {
			key: sessionRes.data.key,
		}),
	]);
	if (deleteAwaitingRes.error) return deleteAwaitingRes;
	if (deleteMediaRes.error) return deleteMediaRes;

	return {
		error: undefined,
		data: undefined,
	};
};

export default abortUploadSession;
