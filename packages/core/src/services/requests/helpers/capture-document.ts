import constants from "../../../constants/constants.js";
import collections from "../../../libs/collection/collections.js";
import { getTableNames } from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import type { RequestType } from "../../../libs/db/tables/requests.js";
import executeHooks from "../../../libs/hooks/execute-hooks.js";
import { copy } from "../../../libs/i18n/index.js";
import { getCollectionPermission } from "../../../libs/permission/collection-permissions.js";
import getActor from "../../../libs/permission/get-actor.js";
import hasAccess from "../../../libs/permission/has-access.js";
import {
	DocumentVersionsRepository,
	RequestDocumentsRepository,
} from "../../../libs/repositories/index.js";
import type { RequestDocumentInput } from "../../../schemas/requests.js";
import type { LucidActor } from "../../../types/hono.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import cloneVersion from "../../documents-versions/clone-version.js";
import checkDocumentAccess from "../../documents/checks/check-document-access.js";
import acquireDocumentWrites from "../../documents/helpers/acquire-document-writes.js";
import canWriteDocument from "./can-write-document.js";
import checkLocaleScope from "./check-locale-scope.js";
import checkPublishedTargets from "./check-published-targets.js";
import createTargets from "./create-targets.js";
import getHookRequest from "./get-hook-request.js";
import resolveTargets from "./resolve-targets.js";

/**
 * Adds a document's targets to a request and captures its content: an editable
 * proposal of latest for update requests, or a read-only copy of the source for
 * publish requests. Unpublish and delete requests capture nothing.
 */
const captureDocument: ServiceFn<
	[
		RequestDocumentInput & {
			request: {
				id: number;
				type: Exclude<RequestType, "create">;
				/** Only the request's creator writes with their own request permission. */
				created_by: number | null;
				/** The content locales the request changes, or null for whole documents. */
				locales: string[] | null;
			};
			user: LucidActor;
			agentRunId?: string;
			/** Callers that already hold the document's write claim. */
			skipDocumentWriteClaims?: boolean;
		},
	],
	undefined
> = async (context, data) => {
	const Versions = new DocumentVersionsRepository(context.db);
	const RequestDocuments = new RequestDocumentsRepository(context.db);

	if (
		!hasAccess({
			user: data.user,
			requiredPermissions: [
				getCollectionPermission(data.collectionKey, "read"),
			],
		}) ||
		!canWriteDocument({
			request: data.request,
			collectionKey: data.collectionKey,
			user: data.user,
		})
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.item.permission"),
				status: 403,
			},
			data: undefined,
		};
	}

	//* update requests always copy latest, and only publish requests choose a source
	const source =
		data.request.type === "update" ? "latest" : (data.source ?? null);
	if (
		data.request.type === "update"
			? data.source !== undefined && data.source !== "latest"
			: (data.request.type === "publish") !== (source !== null)
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.item.source.invalid"),
				status: 400,
			},
			data: undefined,
		};
	}

	const collectionRes = await collections.getSingle(context, {
		key: data.collectionKey,
	});
	if (collectionRes.error) return collectionRes;

	const targetsRes = resolveTargets({
		collection: collectionRes.data,
		type: data.request.type,
		source,
		targets: data.targets ?? [],
	});
	if (targetsRes.error) return targetsRes;

	if (data.request.locales !== null) {
		const scopeRes = checkLocaleScope({
			collection: collectionRes.data,
			localization: context.config.localization,
			locales: data.request.locales,
			source,
			targets: targetsRes.data,
		});
		if (scopeRes.error) return scopeRes;
	}

	await using claims = new AsyncDisposableStack();
	if (!data.skipDocumentWriteClaims) {
		const claimRes = await acquireDocumentWrites(context, {
			collectionKey: data.collectionKey,
			ids: [data.documentId],
		});
		if (claimRes.error) return claimRes;

		claims.use(claimRes.data);
	}

	const [accessRes, tablesRes] = await Promise.all([
		checkDocumentAccess(context, {
			collectionKey: data.collectionKey,
			id: data.documentId,
			pending: false,
		}),
		getTableNames(context, data.collectionKey),
	]);
	if (accessRes.error) return accessRes;
	if (tablesRes.error) return tablesRes;

	if (source === null) {
		const publishedRes = await checkPublishedTargets(context, {
			collectionKey: data.collectionKey,
			documentId: data.documentId,
			targets: targetsRes.data,
		});
		if (publishedRes.error) return publishedRes;

		const documentRes = await RequestDocuments.createSingle({
			data: {
				request_id: data.request.id,
				collection_key: data.collectionKey,
				document_id: data.documentId,
				source: null,
				source_version_id: null,
				approved_version_id: null,
				approved_workflow_stage: null,
			},
			returning: ["id"],
			validation: { enabled: true },
		});
		if (documentRes.error) return documentRes;

		return createTargets(context, {
			requestDocumentId: documentRes.data.id,
			targets: targetsRes.data,
		});
	}

	const sourceRes = await Versions.selectSingle(
		{
			select: ["id"],
			where: [
				{ key: "document_id", operator: "=", value: data.documentId },
				{ key: "type", operator: "=", value: source },
			],
		},
		{ tableName: tablesRes.data.version },
	);
	if (sourceRes.error) return sourceRes;

	if (!sourceRes.data) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.requests.item.source.missing"),
				status: 404,
			},
			data: undefined,
		};
	}

	//* copies of latest stay proposals, so publish requests can refresh them from latest and keep latest's workflow stage
	const versionType =
		source === "latest"
			? constants.collectionBuilder.publishing.proposalVersionType
			: constants.collectionBuilder.publishing.snapshotVersionType;
	const cloneRes = await cloneVersion(context, {
		collectionKey: data.collectionKey,
		documentId: data.documentId,
		fromVersionId: sourceRes.data.id,
		toVersionType: versionType,
		userId: data.user.id,
		agentRunId: data.agentRunId,
	});
	if (cloneRes.error) return cloneRes;

	const documentRes = await RequestDocuments.createSingle({
		data: {
			request_id: data.request.id,
			collection_key: data.collectionKey,
			document_id: data.documentId,
			source,
			source_version_id: cloneRes.data.versionId,
			approved_version_id: null,
			approved_workflow_stage: null,
		},
		returning: ["id"],
		validation: { enabled: true },
	});
	if (documentRes.error) return documentRes;

	const targetsCreateRes = await createTargets(context, {
		requestDocumentId: documentRes.data.id,
		targets: targetsRes.data,
	});
	if (targetsCreateRes.error) return targetsCreateRes;

	const membersRes = await RequestDocuments.selectMultiple({
		select: ["collection_key", "document_id", "source", "source_version_id"],
		where: [{ key: "request_id", operator: "=", value: data.request.id }],
	});
	if (membersRes.error) return membersRes;

	return executeHooks(
		context,
		{
			service: "documents",
			event: "afterVersionCapture",
			config: context.config,
			collectionInstance: collectionRes.data,
		},
		{
			meta: {
				actor: getActor({ userId: data.user.id, agentRunId: data.agentRunId }),
				collection: collectionRes.data,
				collectionKey: data.collectionKey,
				collectionTableNames: tablesRes.data,
				request: getHookRequest({
					id: data.request.id,
					locales: data.request.locales,
					documents: membersRes.data ?? [],
				}),
			},
			data: {
				documentId: data.documentId,
				versionId: cloneRes.data.versionId,
				versionType,
				sourceVersionId: sourceRes.data.id,
				sourceVersionType: source,
			},
		},
	);
};

export default captureDocument;
