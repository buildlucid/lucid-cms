import { randomUUID } from "node:crypto";
import collections from "../../../libs/collection/collections.js";
import getMigrationStatus from "../../../libs/collection/get-collection-migration-status.js";
import getCurrentCollectionMigrationId from "../../../libs/collection/migration/get-current-collection-migration-id.js";
import { getTableNames } from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import type { DocumentUpsertHookOrigin } from "../../../libs/hooks/types.js";
import { copy } from "../../../libs/i18n/index.js";
import getActor from "../../../libs/permission/get-actor.js";
import {
	DocumentIdentitiesRepository,
	DocumentsRepository,
} from "../../../libs/repositories/index.js";
import type { BrickInputSchema } from "../../../schemas/collection-bricks.js";
import type { FieldInputSchema } from "../../../schemas/collection-fields.js";
import type { LucidActor } from "../../../types/hono.js";
import {
	generateKeyBetween,
	isFractionalOrderKey,
} from "../../../utils/helpers/index.js";
import type { ServiceFn } from "../../../utils/services/types.js";
import recordRoutineEvent from "../../agent/helpers/record-routine-event.js";
import createWorkflow from "../../document-workflows/create-single.js";
import resetWorkflowStage from "../../document-workflows/reset-stage.js";
import createDocumentVersion from "../../documents-versions/create-single.js";
import invalidateRequests from "../../requests/helpers/invalidate-requests.js";
import recordTargetChange from "../../requests/helpers/record-target-change.js";
import checkDocumentAccess from "../checks/check-document-access.js";
import checkSingleCollectionDocumentCount from "../checks/check-single-collection-document-count.js";
import notifyChange from "../notify-change.js";
import requiresReview from "./requires-review.js";

/**
 * Persists a full payload. Callers own the transaction and any existing-document claim.
 * A requested document is saved as its create request's proposal instead of latest,
 * and stays hidden until the request is completed. Collections that review updates
 * refuse saves to an existing document's latest, which go through update requests.
 */
const saveDocument: ServiceFn<
	[
		{
			collectionKey: string;
			userId: number | null;
			authUser?: LucidActor;
			agentRunId?: string;

			documentId?: number;
			/** Portable identity for a new document, eg. from an import. Defaults to a new one. */
			uid?: string;
			bricks?: Array<BrickInputSchema>;
			fields?: Array<FieldInputSchema>;
			origin?: DocumentUpsertHookOrigin;
			/** The create request requesting a new document. Only used when creating. */
			createRequestId?: number;
		},
	],
	number
> = async (context, data) => {
	const Document = new DocumentsRepository(context.db);

	// ----------------------------------------------
	// Checks

	const [collectionRes, tableNamesRes] = await Promise.all([
		collections.getSingle(context, { key: data.collectionKey }),
		getTableNames(context, data.collectionKey),
	]);
	if (collectionRes.error) return collectionRes;
	if (tableNamesRes.error) return tableNamesRes;

	if (collectionRes.data.getData.locked) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.error.locked.collection.name"),
				message: copy("server:core.error.locked.collection.message"),
				status: 400,
			},
			data: undefined,
		};
	}

	//* code acting as the system has no user, and still creates
	if (
		data.documentId === undefined &&
		data.userId !== null &&
		!collectionRes.data.getData.actions.create
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.create.unavailable"),
				status: 403,
			},
			data: undefined,
		};
	}

	const [migrationStatusRes, migrationIdRes] = await Promise.all([
		getMigrationStatus(context, { collection: collectionRes.data }),
		getCurrentCollectionMigrationId(context, data.collectionKey),
	]);
	if (migrationStatusRes.error) return migrationStatusRes;
	if (migrationIdRes.error) return migrationIdRes;
	if (migrationStatusRes.data.requiresMigration) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.error.schema.migration.required.name"),
				message: copy("server:core.error.schema.migration.required.message"),
				status: 400,
			},
			data: undefined,
		};
	}

	const createRequestId =
		data.documentId === undefined ? data.createRequestId : undefined;
	const requested = createRequestId !== undefined;
	if (
		data.documentId === undefined &&
		!requested &&
		requiresReview(collectionRes.data, { type: "create" })
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.create.review.required"),
				status: 403,
			},
			data: undefined,
		};
	}

	if (
		data.documentId !== undefined &&
		requiresReview(collectionRes.data, { type: "update" })
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.update.review.required"),
				status: 403,
			},
			data: undefined,
		};
	}

	if (data.documentId !== undefined) {
		const existingDocumentRes = await checkDocumentAccess(context, {
			collectionKey: data.collectionKey,
			id: data.documentId,
			pending: false,
		});
		if (existingDocumentRes.error) return existingDocumentRes;
	}

	const checkDocumentCountRes = await checkSingleCollectionDocumentCount(
		context,
		{
			collectionKey: data.collectionKey,
			collectionMode: collectionRes.data.getData.mode,
			documentId: data.documentId,
			documentTable: tableNamesRes.data.document,
		},
	);
	if (checkDocumentCountRes.error) return checkDocumentCountRes;

	// ----------------------------------------------
	// Data

	//* append new orderable documents after the current last document
	let order: string | undefined;
	if (
		data.documentId === undefined &&
		collectionRes.data.getData.orderable === true
	) {
		const highestOrderRes = await Document.selectHighestOrderKey({
			tableName: tableNamesRes.data.document,
		});
		if (highestOrderRes.error) return highestOrderRes;

		const highestOrder = highestOrderRes.data?.order ?? null;
		order = generateKeyBetween(
			isFractionalOrderKey(highestOrder) ? highestOrder : null,
			null,
		);
	}

	// ----------------------------------------------
	// Upsert document
	const upsertDocRes =
		data.documentId !== undefined
			? { error: undefined, data: { id: data.documentId } }
			: await Document.upsertSingle(
					{
						data: {
							id: data.documentId,
							collection_key: data.collectionKey,
							collection_migration_id: migrationIdRes.data,
							//* only applied on insert; reorders use documentServices.updateOrder
							order: order ?? null,
							create_request_id: createRequestId ?? null,
							created_by: data.userId,
							created_by_run_id: data.agentRunId ?? null,
							updated_by: data.userId,
							updated_by_run_id: data.agentRunId ?? null,
							is_deleted: false,
							updated_at: new Date().toISOString(),
						},
						returning: ["id"],
						validation: {
							enabled: true,
						},
					},
					{
						tableName: tableNamesRes.data.document,
					},
				);
	if (upsertDocRes.error) return upsertDocRes;

	if (data.documentId === undefined) {
		const DocumentIdentities = new DocumentIdentitiesRepository(context.db);
		const identity = await DocumentIdentities.createSingle({
			data: {
				collection_key: data.collectionKey,
				document_id: upsertDocRes.data.id,
				uid: data.uid ?? randomUUID(),
			},
		});
		if (identity.error) return identity;
	}

	// ----------------------------------------------
	// Create and manage document versions
	const createVersionRes = await createDocumentVersion(context, {
		documentId: upsertDocRes.data.id,
		action: data.documentId === undefined ? "create" : "update",
		userId: data.userId,
		authUser: data.authUser,
		agentRunId: data.agentRunId,
		bricks: data.bricks,
		fields: data.fields,
		collection: collectionRes.data,
		origin: data.origin,
		createRequestId,
	});

	if (createVersionRes.error) return createVersionRes;

	if (data.documentId === undefined) {
		const workflowRes = await createWorkflow(context, {
			collectionKey: data.collectionKey,
			documentId: upsertDocRes.data.id,
			versionId: requested ? createVersionRes.data.versionId : null,
			userId: data.userId,
		});
		if (workflowRes.error) return workflowRes;
	}

	if (data.documentId !== undefined) {
		const updated = await Document.updateSingle(
			{
				where: [{ key: "id", operator: "=", value: data.documentId }],
				data: {
					updated_by: data.userId,
					updated_by_run_id: data.agentRunId ?? null,
					updated_at: new Date().toISOString(),
					collection_migration_id: migrationIdRes.data,
				},
			},
			{ tableName: tableNamesRes.data.document },
		);
		if (updated.error) return updated;

		const resetRes = await resetWorkflowStage(context, {
			collection: collectionRes.data,
			tableNames: tableNamesRes.data,
			documentId: data.documentId,
			versionId: createVersionRes.data.versionId,
			versionType: "latest",
			userId: data.userId,
			agentRunId: data.agentRunId,
		});
		if (resetRes.error) return resetRes;

		const { changedLocales } = createVersionRes.data;
		const invalidateRes = await invalidateRequests(context, {
			collectionKey: data.collectionKey,
			documentIds: [data.documentId],
			versionType: "latest",
			changedLocales,
			userId: data.userId,
		});
		if (invalidateRes.error) return invalidateRes;

		const publishedRes = await recordTargetChange(context, {
			collectionKey: data.collectionKey,
			documentId: data.documentId,
			target: "latest",
			changedLocales,
			versionId: createVersionRes.data.versionId,
			userId: data.userId,
			agentRunId: data.agentRunId,
		});
		if (publishedRes.error) return publishedRes;
	}
	//* requested documents stay out of content until their create request is completed
	if (requested) {
		return { error: undefined, data: upsertDocRes.data.id };
	}

	const changed = await notifyChange(context, {
		change:
			data.documentId === undefined
				? { type: "created" }
				: { type: "updated", version: "latest" },
		collectionKey: data.collectionKey,
		ids: [upsertDocRes.data.id],
		actor: getActor(data),
	});
	if (changed.error) return changed;

	const recorded = await recordRoutineEvent(context, {
		event:
			data.documentId === undefined ? "documents:created" : "documents:updated",
		subjects: [
			{
				type: "document",
				collectionKey: data.collectionKey,
				documentId: upsertDocRes.data.id,
			},
		],
		facts: { collections: [data.collectionKey] },
		agentRunId: data.agentRunId,
	});
	if (recorded.error) return recorded;

	return {
		error: undefined,
		data: upsertDocRes.data.id,
	};
};

export default saveDocument;
