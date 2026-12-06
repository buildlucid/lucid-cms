import executeHooks from "../../libs/hooks/execute-hooks.js";
import { copy } from "../../libs/i18n/index.js";
import getActor from "../../libs/permission/get-actor.js";
import {
	RequestDocumentsRepository,
	RequestEventsRepository,
} from "../../libs/repositories/index.js";
import type { LucidActor } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import recordRoutineEvent from "../agent/helpers/record-routine-event.js";
import acquireRequestWrites from "./helpers/acquire-request-writes.js";
import deleteVersions from "./helpers/delete-versions.js";
import dismissApproval from "./helpers/dismiss-approval.js";
import getHookRequest from "./helpers/get-hook-request.js";
import getRequestAccess from "./helpers/get-request-access.js";
import getRequestEventFacts from "./helpers/get-request-event-facts.js";

/**
 * Removes a document and its private versions, then tells afterDocumentRemove
 * hooks what the request still holds. A request always keeps one document.
 */
const removeDocument: ServiceFn<
	[
		{
			id: number;
			requestDocumentId: number;
			user: LucidActor;
			agentRunId?: string;
		},
	],
	undefined
> = async (context, data) => {
	const RequestDocuments = new RequestDocumentsRepository(context.db);
	const RequestEvents = new RequestEventsRepository(context.db);

	const claimRes = await acquireRequestWrites(context, data);
	if (claimRes.error) return claimRes;
	await using _claims = claimRes.data.claims;

	const request = claimRes.data.request;
	if (!getRequestAccess(context, { request, user: data.user }).edit) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.permission"),
				status: 403,
			},
			data: undefined,
		};
	}

	if (request.type === "create") {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.create.fixed"),
				status: 400,
			},
			data: undefined,
		};
	}

	const document = request.documents.find(
		(document) => document.id === data.requestDocumentId,
	);
	if (!document) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.document.not.found"),
				status: 404,
			},
			data: undefined,
		};
	}

	if (request.documents.length === 1) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.document.last"),
				status: 400,
			},
			data: undefined,
		};
	}

	const deleteRes = await RequestDocuments.deleteSingle({
		where: [{ key: "id", operator: "=", value: document.id }],
	});
	if (deleteRes.error) return deleteRes;

	const versionsRes = await deleteVersions(context, {
		collectionKey: document.collection_key,
		documentId: document.document_id,
		versionIds: [
			...new Set([document.source_version_id, document.approved_version_id]),
		].filter((id) => id !== null),
	});
	if (versionsRes.error) return versionsRes;

	const dismissRes = await dismissApproval(context, {
		ids: [request.id],
		userId: data.user.id,
		agentRunId: data.agentRunId,
	});
	if (dismissRes.error) return dismissRes;

	const eventsRes = await RequestEvents.createEvents({
		data: [
			{
				request_id: request.id,
				user_id: data.user.id,
				agent_run_id: data.agentRunId ?? null,
				type: "document_removed",
				metadata: {
					collectionKey: document.collection_key,
					documentId: document.document_id,
				},
			},
		],
	});
	if (eventsRes.error) return eventsRes;

	const recordedRes = await recordRoutineEvent(context, {
		event: "requests:updated",
		subjects: [{ type: "request", requestId: request.id }],
		facts: () => getRequestEventFacts(context, { requestId: request.id }),
		agentRunId: data.agentRunId,
	});
	if (recordedRes.error) return recordedRes;

	return executeHooks(
		context,
		{
			service: "requests",
			event: "afterDocumentRemove",
			config: context.config,
		},
		{
			meta: {
				actor: getActor({ userId: data.user.id, agentRunId: data.agentRunId }),
			},
			data: {
				request: getHookRequest({
					id: request.id,
					locales: request.locales,
					documents: request.documents.filter(
						(member) => member.id !== document.id,
					),
				}),
				collectionKey: document.collection_key,
				documentId: document.document_id,
			},
		},
	);
};

export default removeDocument;
