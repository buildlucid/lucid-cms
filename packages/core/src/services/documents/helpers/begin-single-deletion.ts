import type {
	CollectionTableNames,
	ServiceFn,
} from "../../../exports/types.js";
import collections from "../../../libs/collection/collections.js";
import type CollectionDefinition from "../../../libs/collection/definitions/collection/index.js";
import { getTableNames } from "../../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import formatter from "../../../libs/formatters/index.js";
import { copy } from "../../../libs/i18n/index.js";
import type { Actor } from "../../../libs/permission/actor.js";
import { DocumentsRepository } from "../../../libs/repositories/index.js";
import checkDocumentAccess from "../checks/check-document-access.js";
import executeDeleteHook from "./execute-delete-hook.js";
import requiresReview from "./requires-review.js";

const beginSingleDeletion: ServiceFn<
	[
		{
			id: number;
			collectionKey: string;
			actor: Actor;
			hardDelete: boolean;
			activeOnly?: boolean;
			rejectLocked?: boolean;
		},
	],
	{
		collection: CollectionDefinition;
		documents: DocumentsRepository;
		tableNames: CollectionTableNames;
	}
> = async (context, data) => {
	const collectionRes = await collections.getSingle(context, {
		key: data.collectionKey,
	});
	if (collectionRes.error) return collectionRes;
	if (data.rejectLocked && collectionRes.data.getData.locked) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.error.locked.collection.name"),
				message: copy("server:core.error.locked.collection.message.delete"),
				status: 400,
			},
			data: undefined,
		};
	}

	const Documents = new DocumentsRepository(context.db);

	const tableNamesRes = await getTableNames(context, data.collectionKey);
	if (tableNamesRes.error) return tableNamesRes;

	//* a requested document only exists as its create request's proposal, so it is closed, not deleted
	const accessRes = await checkDocumentAccess(context, {
		collectionKey: data.collectionKey,
		id: data.id,
		pending: false,
	});
	if (accessRes.error) return accessRes;

	const documentRes = await Documents.selectSingle(
		{
			select: ["id", "is_deleted"],
			where: [
				{
					key: "id",
					operator: "=",
					value: data.id,
				},
				{
					key: "collection_key",
					operator: "=",
					value: data.collectionKey,
				},
				...(data.activeOnly
					? [
							{
								key: "is_deleted" as const,
								operator: "=" as const,
								value: context.config.db.getDefault("boolean", "false"),
							},
						]
					: []),
			],
			validation: {
				enabled: true,
				defaultError: {
					type: "basic",
					message: copy("server:core.documents.not.found.message"),
					status: 404,
				},
			},
		},
		{
			tableName: tableNamesRes.data.document,
		},
	);
	if (documentRes.error) return documentRes;

	//* collections that review deletions only delete binned documents directly
	if (
		requiresReview(collectionRes.data, { type: "delete" }) &&
		!formatter.formatBoolean(documentRes.data.is_deleted)
	) {
		return {
			error: {
				type: "basic",
				message: copy("server:core.documents.delete.review.required"),
				status: 403,
			},
			data: undefined,
		};
	}

	const hookRes = await executeDeleteHook(context, {
		event: "beforeDelete",
		collection: collectionRes.data,
		collectionKey: data.collectionKey,
		tableNames: tableNamesRes.data,
		actor: data.actor,
		ids: [data.id],
		hardDelete: data.hardDelete,
	});
	if (hookRes.error) return hookRes;

	return {
		error: undefined,
		data: {
			collection: collectionRes.data,
			documents: Documents,
			tableNames: tableNamesRes.data,
		},
	};
};

export default beginSingleDeletion;
