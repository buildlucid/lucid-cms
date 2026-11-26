import buildTableName from "../../libs/collection/helpers/build-table-name.js";
import type { ToolkitDocumentsNotifyChangeInput } from "../../libs/toolkit/documents/notify-change/index.js";
import type { ServiceFn } from "../../utils/services/types.js";
import notifyDependants from "../document-references/notify-dependants.js";
import emitDocumentChange from "./helpers/emit-change.js";
import invalidateContentDocumentCache from "./helpers/invalidate-content-cache.js";

/** Call after persistence; write services must maintain references. */
const notifyChange: ServiceFn<
	[ToolkitDocumentsNotifyChangeInput],
	undefined
> = async (context, data) => {
	//* changes without a version, such as creates, deletes and reordering, affect every version
	const version =
		data.change && "version" in data.change ? data.change.version : undefined;

	if (data.ids.length > 0) {
		await invalidateContentDocumentCache(context, data.collectionKey, version);
	}

	const emitted = await emitDocumentChange(context, data);
	if (emitted.error || data.ids.length === 0) return emitted;

	const table = buildTableName(
		"document",
		{ collection: data.collectionKey },
		null,
	);
	if (table.error) return table;

	return notifyDependants(context, {
		resource: "documents",
		table: table.data.name,
		ids: data.ids,
		collectionKey: data.collectionKey,
		version,
	});
};
export default notifyChange;
