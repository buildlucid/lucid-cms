import { randomUUID } from "node:crypto";
import resolveCollectionLocalization from "../../libs/collection/helpers/resolve-collection-localization.js";
import { documentVersionsFormatter } from "../../libs/formatters/index.js";
import executeHooks from "../../libs/hooks/execute-hooks.js";
import type {
	DocumentUpsertHookExecution,
	DocumentUpsertHookOrigin,
} from "../../libs/hooks/types.js";
import { copy } from "../../libs/i18n/index.js";
import getActor from "../../libs/permission/get-actor.js";
import {
	DocumentsRepository,
	DocumentVersionsRepository,
} from "../../libs/repositories/index.js";
import mergeLocaleContent from "../../libs/translations/merge-locale-content.js";
import type { BrickInputSchema } from "../../schemas/collection-bricks.js";
import type { FieldInputSchema } from "../../schemas/collection-fields.js";
import type { LucidActor } from "../../types/hono.js";
import type { DocumentVersionUpdateResponse } from "../../types/response.js";
import type { ServiceFn } from "../../utils/services/types.js";
import withTransaction from "../../utils/services/with-transaction.js";
import recordRoutineEvent from "../agent/helpers/record-routine-event.js";
import checkSaveHold from "../document-editors/check-save-hold.js";
import resetStage from "../document-workflows/reset-stage.js";
import checkDuplicateOrder from "../documents-bricks/checks/check-duplicate-order.js";
import checkValidateBricksFields from "../documents-bricks/checks/check-validate-bricks-fields.js";
import createDocumentBricks from "../documents-bricks/create-multiple.js";
import deleteDocumentBricks from "../documents-bricks/delete-multiple.js";
import acquireDocumentWrites from "../documents/helpers/acquire-document-writes.js";
import keepRestrictedContent from "../documents/helpers/keep-restricted-content.js";
import notifyChange from "../documents/notify-change.js";
import invalidateRequests from "../requests/helpers/invalidate-requests.js";
import recordProposalActivity from "../requests/helpers/record-proposal-activity.js";
import recordTargetChange from "../requests/helpers/record-target-change.js";
import getUpdateContext, {
	type UpdatePurpose,
} from "./helpers/get-update-context.js";
import readStoredContent from "./helpers/read-stored-content.js";

const updateSingle: ServiceFn<
	[
		{
			collectionKey: string;
			userId: number | null;
			authUser?: LucidActor;
			agentRunId?: string;
			/** Why the version is saved, passed to `beforeUpsert` hooks. Defaults to a standard save. */
			origin?: DocumentUpsertHookOrigin;
			documentId: number;
			versionId: number;
			/** Callers that already hold the document's write claim, eg. request syncs. */
			skipDocumentWriteClaims?: boolean;
			/** The content the edit was based on. The update is refused when the version has been saved since. */
			baseContentId?: string;
			/** The admin tab saving, refused if another tab holds the version. */
			editorTabId?: string;
			/** `align` when replacing the content with another version's, which a publish request's copy of latest allows. */
			purpose?: Extract<UpdatePurpose, "content" | "align">;
			/** Saves another version's stored content as it is, without `beforeUpsert` transforms or new translation records, so the version holds exactly that content. */
			exact?: boolean;

			bricks?: Array<BrickInputSchema>;
			fields?: Array<FieldInputSchema>;
		},
	],
	DocumentVersionUpdateResponse
> = (context, data) =>
	withTransaction(
		context,
		async (context) => {
			await using claims = new AsyncDisposableStack();
			if (!data.skipDocumentWriteClaims) {
				const claimRes = await acquireDocumentWrites(context, {
					collectionKey: data.collectionKey,
					ids: [data.documentId],
				});
				if (claimRes.error) return claimRes;

				claims.use(claimRes.data);
			}

			const Version = new DocumentVersionsRepository(context.db);

			// ----------------------------------------------
			// Checks

			const updateContextRes = await getUpdateContext(context, {
				collectionKey: data.collectionKey,
				documentId: data.documentId,
				versionId: data.versionId,
				authUser: data.authUser,
				purpose: data.purpose,
			});
			if (updateContextRes.error) return updateContextRes;

			if (
				data.baseContentId !== undefined &&
				data.baseContentId !== updateContextRes.data.contentId
			) {
				return {
					error: {
						type: "basic",
						name: copy("server:core.documents.versions.changed.name"),
						message: copy("server:core.documents.versions.changed.message"),
						status: 409,
					},
					data: undefined,
				};
			}

			if (data.editorTabId !== undefined && data.userId !== null) {
				const held = await checkSaveHold(context, {
					collectionKey: data.collectionKey,
					documentId: data.documentId,
					requestId: updateContextRes.data.request?.id ?? null,
					tabId: data.editorTabId,
					userId: data.userId,
				});
				if (held.error) return held;
			}

			const contentRes = await keepRestrictedContent(context, {
				collection: updateContextRes.data.collection,
				actor: data.authUser,
				documentId: data.documentId,
				versionId: data.versionId,
				bricks: data.bricks,
				fields: data.fields,
			});
			if (contentRes.error) return contentRes;

			const previousRes = await readStoredContent(context, {
				collection: updateContextRes.data.collection,
				documentId: data.documentId,
				versionId: data.versionId,
			});
			if (previousRes.error) return previousRes;

			//* proposals of locale-limited requests only change those locales, so everything else stays as stored
			const requestLocales = updateContextRes.data.request?.locales ?? null;
			const content =
				requestLocales !== null && previousRes.data
					? mergeLocaleContent({
							collection: updateContextRes.data.collection,
							localization: resolveCollectionLocalization({
								localization: context.config.localization,
								collection: updateContextRes.data.collection,
							}),
							target: previousRes.data,
							source: contentRes.data,
							locales: requestLocales,
						})
					: contentRes.data;

			const actor = getActor(data);
			const execution: DocumentUpsertHookExecution = {
				action: "update",
				origin: data.origin ?? { type: "standard" },
			};

			//* an exact copy already went through beforeUpsert when its content was saved, and transforms would change it
			const hookResponse = data.exact
				? {
						error: undefined,
						data: { bricks: content.bricks, fields: content.fields },
					}
				: await executeHooks(
						context,
						{
							service: "documents",
							event: "beforeUpsert",
							config: context.config,
							collectionInstance: updateContextRes.data.collection,
						},
						{
							meta: {
								collection: updateContextRes.data.collection,
								collectionKey: data.collectionKey,
								actor,
								collectionTableNames: updateContextRes.data.tableNames,
								request: updateContextRes.data.request,
								execution: { ...execution, mode: "upsert", willPersist: true },
							},
							data: {
								documentId: data.documentId,
								versionId: data.versionId,
								versionType: updateContextRes.data.versionType,
								bricks: content.bricks,
								fields: content.fields,
							},
						},
					);
			if (hookResponse.error) return hookResponse;

			const checkBrickOrderRes = checkDuplicateOrder(
				hookResponse.data.bricks ?? [],
			);
			if (checkBrickOrderRes.error) return checkBrickOrderRes;

			const checkValidateRes = await checkValidateBricksFields(context, {
				existingVersion: { id: data.versionId, documentId: data.documentId },
				collection: updateContextRes.data.collection,
				bricks: hookResponse.data.bricks ?? [],
				fields: hookResponse.data.fields ?? [],
				authUser: data.authUser,
				locales: requestLocales,
			});
			if (checkValidateRes.error) return checkValidateRes;

			// ----------------------------------------------
			// Update document

			const deleteBricksRes = await deleteDocumentBricks(context, {
				versionId: data.versionId,
				documentId: data.documentId,
				collectionKey: data.collectionKey,
			});
			if (deleteBricksRes.error) return deleteBricksRes;

			// Save bricks for the new version
			const createMultipleBricks = await createDocumentBricks(context, {
				versionId: data.versionId,
				documentId: data.documentId,
				bricks: hookResponse.data.bricks,
				fields: hookResponse.data.fields,
				previous: previousRes.data,
				collection: updateContextRes.data.collection,
				skipValidation: true,
				exact: data.exact,
			});
			if (createMultipleBricks.error) return createMultipleBricks;

			// Fire afterUpsert hook, including for exact copies, as the version's content still changed
			const hookAfterRes = await executeHooks(
				context,
				{
					service: "documents",
					event: "afterUpsert",
					config: context.config,
					collectionInstance: updateContextRes.data.collection,
				},
				{
					meta: {
						collection: updateContextRes.data.collection,
						collectionKey: data.collectionKey,
						actor,
						collectionTableNames: updateContextRes.data.tableNames,
						request: updateContextRes.data.request,
						execution,
					},
					data: {
						documentId: data.documentId,
						versionId: data.versionId,
						versionType: updateContextRes.data.versionType,
						bricks: hookResponse.data.bricks || [],
						fields: hookResponse.data.fields || [],
					},
				},
			);
			if (hookAfterRes.error) return hookAfterRes;

			const contentId = randomUUID();
			const updatedAt = new Date().toISOString();
			const updateVersionRes = await Version.updateSingle(
				{
					where: [{ key: "id", operator: "=", value: data.versionId }],
					data: {
						content_id: contentId,
						collection_migration_id: updateContextRes.data.migrationId,
						updated_by: data.userId,
						updated_by_run_id: data.agentRunId ?? null,
						updated_at: updatedAt,
					},
					returning: ["id", "type", "content_id", "updated_at"],
					validation: {
						enabled: true,
					},
				},
				{ tableName: updateContextRes.data.tableNames.version },
			);
			if (updateVersionRes.error) return updateVersionRes;

			if (updateContextRes.data.versionType === "latest") {
				const Documents = new DocumentsRepository(context.db);
				const documentUpdate = await Documents.updateSingle(
					{
						where: [{ key: "id", operator: "=", value: data.documentId }],
						data: {
							updated_by: data.userId,
							updated_by_run_id: data.agentRunId ?? null,
							updated_at: updatedAt,
						},
					},
					{ tableName: updateContextRes.data.tableNames.document },
				);
				if (documentUpdate.error) return documentUpdate;
			}

			const { changedLocales } = createMultipleBricks.data;
			const invalidateRes = await invalidateRequests(context, {
				collectionKey: data.collectionKey,
				documentIds: [data.documentId],
				...(updateContextRes.data.versionType === "latest"
					? { versionType: "latest", changedLocales }
					: { versionId: data.versionId }),
				userId: data.userId,
			});
			if (invalidateRes.error) return invalidateRes;

			if (updateContextRes.data.versionType === "latest") {
				const publishedRes = await recordTargetChange(context, {
					collectionKey: data.collectionKey,
					documentId: data.documentId,
					target: "latest",
					changedLocales,
					versionId: data.versionId,
					userId: data.userId,
					agentRunId: data.agentRunId,
				});
				if (publishedRes.error) return publishedRes;

				const recordedRes = await recordRoutineEvent(context, {
					event: "documents:updated",
					subjects: [
						{
							type: "document",
							collectionKey: data.collectionKey,
							documentId: data.documentId,
						},
					],
					facts: { collections: [data.collectionKey] },
					agentRunId: data.agentRunId,
				});
				if (recordedRes.error) return recordedRes;
			} else {
				const activityRes = await recordProposalActivity(context, {
					type: "proposal_edited",
					collectionKey: data.collectionKey,
					documentId: data.documentId,
					versionId: data.versionId,
					userId: data.userId,
					agentRunId: data.agentRunId,
				});
				if (activityRes.error) return activityRes;
			}

			const resetRes = await resetStage(context, {
				collection: updateContextRes.data.collection,
				tableNames: updateContextRes.data.tableNames,
				documentId: data.documentId,
				versionId: data.versionId,
				versionType: updateContextRes.data.versionType,
				userId: data.userId,
				agentRunId: data.agentRunId,
			});
			if (resetRes.error) return resetRes;

			const changed = await notifyChange(context, {
				change: { type: "updated", version: updateContextRes.data.versionType },
				collectionKey: data.collectionKey,
				ids: [data.documentId],
				actor,
			});
			if (changed.error) return changed;

			return {
				error: undefined,
				data: documentVersionsFormatter.formatUpdateSingle({
					documentId: data.documentId,
					version: updateVersionRes.data,
				}),
			};
		},
		{ isolate: true },
	);

export default updateSingle;
