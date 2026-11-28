import { copy } from "../../libs/i18n/index.js";
import { hasMultipartUploadSessions } from "../../libs/media-storage/resumable-upload-sessions.js";
import { MediaUploadSessionsRepository } from "../../libs/repositories/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkHasMediaStorage from "./checks/check-has-media-storage.js";

const getUploadPartUrls: ServiceFn<
	[
		{
			sessionId: string;
			/** Only the user who started a session can continue it. */
			userId: number;
			partNumbers: number[];
		},
	],
	{
		parts: Array<{
			partNumber: number;
			url: string;
			headers?: Record<string, string>;
		}>;
	}
> = async (context, data) => {
	const MediaUploadSessions = new MediaUploadSessionsRepository(context.db);
	const sessionRes = await MediaUploadSessions.selectSingle({
		select: [
			"key",
			"adapter_key",
			"adapter_upload_id",
			"protocol",
			"expires_at",
			"status",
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
	if (
		sessionRes.data.protocol !== "multipart-parts" ||
		!hasMultipartUploadSessions(storage)
	) {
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

	const urlsRes = await storage.getUploadPartUrls(context, {
		key: sessionRes.data.key,
		uploadId: sessionRes.data.adapter_upload_id,
		partNumbers: data.partNumbers,
		expiresAt: new Date(
			sessionRes.data.expires_at as string | Date,
		).toISOString(),
	});
	if (urlsRes.error) return urlsRes;

	return {
		error: undefined,
		data: urlsRes.data,
	};
};

export default getUploadPartUrls;
