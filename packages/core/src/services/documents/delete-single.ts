import type { ServiceFn } from "../../exports/types.js";
import getActor from "../../libs/permission/get-actor.js";
import type { DocumentEditToken } from "../../libs/toolkit/documents/types.js";
import withTransaction from "../../utils/services/with-transaction.js";
import deletePreviewSessionsForDocuments from "../preview-sessions/delete-for-documents.js";
import invalidateRequests from "../requests/helpers/invalidate-requests.js";
import deleteSinglePermanently from "./delete-single-permanently.js";
import acquireDocumentWrites from "./helpers/acquire-document-writes.js";
import beginSingleDeletion from "./helpers/begin-single-deletion.js";
import checkEditToken from "./helpers/check-edit-token.js";
import executeDeleteHook from "./helpers/execute-delete-hook.js";
import notifyChange from "./notify-change.js";
import nullifyDocumentReferences from "./nullify-document-references.js";

const deleteSingle: ServiceFn<
	[
		{
			id: number;
			collectionKey: string;
			userId: number | null;
			/** The agent run doing it, for `userId` or the system. */
			agentRunId?: string;
			hard?: boolean;
			ifUnchanged?: DocumentEditToken;
		},
	],
	undefined
> = (context, data) => {
	if (data.hard) return deleteSinglePermanently(context, data);

	return withTransaction(
		context,
		async (context) => {
			const acquired = await acquireDocumentWrites(context, {
				collectionKey: data.collectionKey,
				ids: [data.id],
			});
			if (acquired.error) return acquired;

			await using _claims = acquired.data;

			const token = await checkEditToken(context, data);
			if (token.error) return token;

			const actor = getActor(data);
			const beginRes = await beginSingleDeletion(context, {
				id: data.id,
				collectionKey: data.collectionKey,
				actor,
				hardDelete: false,
				activeOnly: true,
				rejectLocked: true,
			});
			if (beginRes.error) return beginRes;

			const { collection, documents, tableNames } = beginRes.data;

			const [deletePageRes, deleteRelationsRes, deletePreviewsRes] =
				await Promise.all([
					documents.updateSingle(
						{
							where: [
								{
									key: "id",
									operator: "=",
									value: data.id,
								},
							],
							data: {
								is_deleted: true,
								deleted_at: new Date().toISOString(),
								deleted_by: data.userId,
								deleted_by_run_id: data.agentRunId ?? null,
							},
							returning: ["id"],
							validation: {
								enabled: true,
							},
						},
						{
							tableName: tableNames.document,
						},
					),
					nullifyDocumentReferences(context, {
						collectionKey: collection.key,
						documentIds: [data.id],
						actor,
					}),
					deletePreviewSessionsForDocuments(context, {
						collectionKey: data.collectionKey,
						documentIds: [data.id],
					}),
				]);
			if (deletePageRes.error) return deletePageRes;
			if (deleteRelationsRes.error) return deleteRelationsRes;
			if (deletePreviewsRes.error) return deletePreviewsRes;

			const invalidateRequestsRes = await invalidateRequests(context, {
				collectionKey: data.collectionKey,
				documentIds: [data.id],
			});
			if (invalidateRequestsRes.error) return invalidateRequestsRes;

			const hookAfterRes = await executeDeleteHook(context, {
				event: "afterDelete",
				collection,
				collectionKey: data.collectionKey,
				tableNames,
				actor,
				ids: [data.id],
				hardDelete: false,
			});
			if (hookAfterRes.error) return hookAfterRes;

			const changed = await notifyChange(context, {
				change: { type: "deleted", permanent: false },
				collectionKey: data.collectionKey,
				ids: [data.id],
				actor,
			});
			if (changed.error) return changed;

			return {
				error: undefined,
				data: undefined,
			};
		},
		{ isolate: true },
	);
};

export default deleteSingle;
