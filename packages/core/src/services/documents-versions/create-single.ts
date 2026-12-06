import { randomUUID } from "node:crypto";
import constants from "../../constants/constants.js";
import type CollectionDefinition from "../../libs/collection/definitions/collection/index.js";
import getCurrentCollectionMigrationId from "../../libs/collection/migration/get-current-collection-migration-id.js";
import { getTableNames } from "../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import executeHooks from "../../libs/hooks/execute-hooks.js";
import type {
	DocumentHookRequest,
	DocumentUpsertHookExecution,
	DocumentUpsertHookOrigin,
} from "../../libs/hooks/types.js";
import getActor from "../../libs/permission/get-actor.js";
import { DocumentVersionsRepository } from "../../libs/repositories/index.js";
import type { BrickInputSchema } from "../../schemas/collection-bricks.js";
import type { FieldInputSchema } from "../../schemas/collection-fields.js";
import type { LucidActor } from "../../types/hono.js";
import type { ServiceFn } from "../../utils/services/types.js";
import createDocumentBricks from "../documents-bricks/create-multiple.js";
import keepRestrictedContent from "../documents/helpers/keep-restricted-content.js";
import readStoredContent from "./helpers/read-stored-content.js";

/**
 * Creates a new latest version. A requested document's content is instead
 * created as the proposal of its create request, so it has no latest version
 * until the request is completed.
 */
const createSingle: ServiceFn<
	[
		{
			documentId: number;
			/** `create` when the document is new, `update` when an existing one is saved, passed to upsert hooks. */
			action: DocumentUpsertHookExecution["action"];
			collection: CollectionDefinition;
			userId: number | null;
			authUser?: LucidActor;
			agentRunId?: string;
			bricks?: Array<BrickInputSchema>;
			fields?: Array<FieldInputSchema>;
			origin?: DocumentUpsertHookOrigin;
			/** The create request requesting a new document. */
			createRequestId?: number;
		},
	],
	{
		versionId: number;
		/** The locales whose values changed from the previous latest, with null for shared content. Null for a document's first version. */
		changedLocales: Array<string | null> | null;
	}
> = async (context, data) => {
	const [tableNamesRes, migrationIdRes] = await Promise.all([
		getTableNames(context, data.collection.key),
		getCurrentCollectionMigrationId(context, data.collection.key),
	]);
	if (tableNamesRes.error) return tableNamesRes;
	if (migrationIdRes.error) return migrationIdRes;

	const DocumentVersions = new DocumentVersionsRepository(context.db);

	const versionType =
		data.createRequestId === undefined
			? "latest"
			: constants.collectionBuilder.publishing.proposalVersionType;

	//* New create-request proposals have no previous latest version to replace.
	const currentLatestRes =
		data.createRequestId === undefined
			? await DocumentVersions.selectSingle(
					{
						select: ["id"],
						where: [
							{ key: "document_id", operator: "=", value: data.documentId },
							{ key: "type", operator: "=", value: "latest" },
						],
					},
					{ tableName: tableNamesRes.data.version },
				)
			: undefined;
	if (currentLatestRes?.error) return currentLatestRes;

	const previousLatestId = currentLatestRes?.data?.id;

	const previousRes =
		previousLatestId === undefined
			? undefined
			: await readStoredContent(context, {
					collection: data.collection,
					documentId: data.documentId,
					versionId: previousLatestId,
				});
	if (previousRes?.error) return previousRes;

	const contentRes = await keepRestrictedContent(context, {
		collection: data.collection,
		actor: data.authUser,
		documentId: data.documentId,
		versionId: previousLatestId,
		bricks: data.bricks,
		fields: data.fields,
	});
	if (contentRes.error) return contentRes;

	if (previousLatestId !== undefined) {
		//* Stage the previous latest as a revision, deleting it after completion if revisions are off.
		const stagePreviousRes = await DocumentVersions.updateSingle(
			{
				where: [
					{
						key: "id",
						operator: "=",
						value: previousLatestId,
					},
				],
				data: {
					type: "revision",
				},
			},
			{
				tableName: tableNamesRes.data.version,
			},
		);
		if (stagePreviousRes.error) return stagePreviousRes;
	}

	const newVersionRes = await DocumentVersions.createVersion(
		{
			collection_key: data.collection.key,
			collection_migration_id: migrationIdRes.data,
			document_id: data.documentId,
			type: versionType,
			content_id: randomUUID(),
			created_by: data.userId,
			created_by_run_id: data.agentRunId ?? null,
			updated_by: data.userId,
			updated_by_run_id: data.agentRunId ?? null,
		},
		{
			tableName: tableNamesRes.data.version,
		},
	);
	if (newVersionRes.error) return newVersionRes;

	//* a requested document is its create request's only document
	const request: DocumentHookRequest | undefined =
		data.createRequestId === undefined
			? undefined
			: {
					id: data.createRequestId,
					locales: null,
					documents: [
						{
							collectionKey: data.collection.key,
							documentId: data.documentId,
							source: "latest",
							versionId: newVersionRes.data.id,
						},
					],
				};

	const actor = getActor(data);
	const execution: DocumentUpsertHookExecution = {
		action: data.action,
		origin: data.origin ?? { type: "standard" },
	};

	// ----------------------------------------------
	// Fire beforeUpsert transform hooks
	const hookResponse = await executeHooks(
		context,
		{
			service: "documents",
			event: "beforeUpsert",
			config: context.config,
			collectionInstance: data.collection,
		},
		{
			meta: {
				collection: data.collection,
				collectionKey: data.collection.key,
				actor,
				collectionTableNames: tableNamesRes.data,
				request,
				execution: { ...execution, mode: "upsert", willPersist: true },
			},
			data: {
				documentId: data.documentId,
				versionId: newVersionRes.data.id,
				versionType: versionType,
				bricks: contentRes.data.bricks,
				fields: contentRes.data.fields,
			},
		},
	);
	if (hookResponse.error) return hookResponse;

	// Save bricks for the new version
	const createMultipleBricks = await createDocumentBricks(context, {
		versionId: newVersionRes.data.id,
		previousVersionId: previousLatestId,
		documentId: data.documentId,
		bricks: hookResponse.data.bricks,
		fields: hookResponse.data.fields,
		previous: previousRes?.data ?? null,
		collection: data.collection,
		authUser: data.authUser,
		//* the source content is already persisted and may predate current field
		//* validation; duplication still runs transform hooks before cloning it
		skipValidation: data.origin?.type === "duplicate",
	});
	if (createMultipleBricks.error) return createMultipleBricks;

	// ----------------------------------------------
	// Fire afterUpsert hook
	const hookAfterRes = await executeHooks(
		context,
		{
			service: "documents",
			event: "afterUpsert",
			config: context.config,
			collectionInstance: data.collection,
		},
		{
			meta: {
				collection: data.collection,
				collectionKey: data.collection.key,
				actor,
				collectionTableNames: tableNamesRes.data,
				request,
				execution,
			},
			data: {
				documentId: data.documentId,
				versionId: newVersionRes.data.id,
				versionType: versionType,
				bricks: hookResponse.data.bricks || [],
				fields: hookResponse.data.fields || [],
			},
		},
	);
	if (hookAfterRes.error) return hookAfterRes;

	if (
		previousLatestId !== undefined &&
		!data.collection.getData.revisions.enabled
	) {
		const finalizePreviousRes = await DocumentVersions.deleteVersions(
			{
				collectionKey: data.collection.key,
				documentId: data.documentId,
				where: [
					{
						key: "id",
						operator: "=",
						value: previousLatestId,
					},
				],
			},
			{
				tableName: tableNamesRes.data.version,
			},
		);

		if (finalizePreviousRes.error) return finalizePreviousRes;
	}

	return {
		error: undefined,
		data: {
			versionId: newVersionRes.data.id,
			changedLocales: createMultipleBricks.data.changedLocales,
		},
	};
};

export default createSingle;
