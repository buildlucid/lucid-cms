import { defineAdminSlot } from "@lucidcms/core";
import {
	COMPONENTS_MODULE,
	FORMS_COLLECTION_KEY,
	PLUGIN_KEY,
} from "../../../constants.js";

/** Shows each field's label in its brick's header, so a closed form reads as its questions. */
const fieldSummaryConfig = () =>
	defineAdminSlot({
		key: `${PLUGIN_KEY}:field-summary`,
		slot: "brick.header",
		match: { collection: FORMS_COLLECTION_KEY, kind: "builder" },
		component: { module: COMPONENTS_MODULE, export: "FieldSummary" },
	});

export default fieldSummaryConfig;
