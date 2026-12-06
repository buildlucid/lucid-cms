import collections from "../../libs/collection/collections.js";
import { getTableNames } from "../../libs/collection/schema/runtime/runtime-schema-selectors.js";
import { copy } from "../../libs/i18n/index.js";
import getActor from "../../libs/permission/get-actor.js";
import { DocumentsRepository } from "../../libs/repositories/index.js";
import {
	generateKeyBetween,
	isFractionalOrderKey,
} from "../../utils/helpers/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import checkDocumentAccess from "./checks/check-document-access.js";
import notifyChange from "./notify-change.js";

/** Moves a document between two manual-order neighbors. */
const updateOrder: ServiceFn<
	[
		{
			collectionKey: string;
			documentId: number;
			/** Previous neighbor, or null when moving to the start. */
			previousDocumentId: number | null;
			/** Next neighbor, or null when moving to the end. */
			nextDocumentId: number | null;
			userId: number | null;
		},
	],
	undefined
> = async (context, data) => {
	const Document = new DocumentsRepository(context.db);

	// ----------------------------------------------
	// Checks

	//* check collection
	const collectionRes = await collections.getSingle(context, {
		key: data.collectionKey,
	});
	if (collectionRes.error) return collectionRes;

	if (collectionRes.data.getData.orderable !== true) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.documents.order.not.orderable.name"),
				message: copy("server:core.documents.order.not.orderable.message"),
				status: 400,
			},
			data: undefined,
		};
	}

	//* validate neighbor ids
	if (
		data.previousDocumentId === data.documentId ||
		data.nextDocumentId === data.documentId ||
		(data.previousDocumentId !== null &&
			data.previousDocumentId === data.nextDocumentId)
	) {
		return {
			error: {
				type: "basic",
				name: copy("server:core.documents.order.invalid.name"),
				message: copy("server:core.documents.order.invalid.message"),
				status: 400,
			},
			data: undefined,
		};
	}

	const tableNamesRes = await getTableNames(context, data.collectionKey);
	if (tableNamesRes.error) return tableNamesRes;

	//* check moved and neighbor documents
	const documentAccessRes = await checkDocumentAccess(context, {
		collectionKey: data.collectionKey,
		ids: [
			data.documentId,
			...(data.previousDocumentId !== null ? [data.previousDocumentId] : []),
			...(data.nextDocumentId !== null ? [data.nextDocumentId] : []),
		],
		pending: false,
	});
	if (documentAccessRes.error) return documentAccessRes;

	// ----------------------------------------------
	// Compute order bounds
	const neighborIds = [
		...(data.previousDocumentId !== null ? [data.previousDocumentId] : []),
		...(data.nextDocumentId !== null ? [data.nextDocumentId] : []),
	];

	const neighborKeysRes = await Document.selectOrderKeysByIds(
		{
			ids: neighborIds,
		},
		{
			tableName: tableNamesRes.data.document,
		},
	);
	if (neighborKeysRes.error) return neighborKeysRes;

	const orderKeyForId = (id: number | null): string | null => {
		if (id === null) return null;
		const key = neighborKeysRes.data?.find((row) => row.id === id)?.order;
		return isFractionalOrderKey(key) ? key : null;
	};

	const previousKey = orderKeyForId(data.previousDocumentId);
	const nextKey = orderKeyForId(data.nextDocumentId);

	//* append when stored bounds cannot be split
	const order = generateKeyBetween(
		previousKey,
		previousKey !== null && nextKey !== null && previousKey >= nextKey
			? null
			: nextKey,
	);

	// ----------------------------------------------
	// Update document row
	const updateRes = await Document.updateSingle(
		{
			where: [
				{
					key: "id",
					operator: "=",
					value: data.documentId,
				},
			],
			data: {
				order,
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
	if (updateRes.error) return updateRes;

	const changed = await notifyChange(context, {
		change: { type: "updated" },
		collectionKey: data.collectionKey,
		ids: [data.documentId],
		actor: getActor(data),
	});
	if (changed.error) return changed;

	return {
		error: undefined,
		data: undefined,
	};
};

export default updateOrder;
