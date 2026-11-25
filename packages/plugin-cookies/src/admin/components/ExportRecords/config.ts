import { defineAdminSlot } from "@lucidcms/core";
import {
	COMPONENTS_MODULE,
	PLUGIN_KEY,
	SETTINGS_COLLECTION_KEY,
	SETTINGS_READ_PERMISSION,
} from "../../../constants.js";

/**
 * Adds a section for exporting consent records to the settings' sidebar, above their details.
 * `retentionDays` is how long records are kept, which is the longest period it offers.
 */
const exportRecordsConfig = (retentionDays: number) =>
	defineAdminSlot({
		key: `${PLUGIN_KEY}:export-records`,
		slot: "document.sidebar",
		match: { collection: SETTINGS_COLLECTION_KEY },
		position: { before: "details" },
		permission: [SETTINGS_READ_PERMISSION],
		component: { module: COMPONENTS_MODULE, export: "ExportRecords" },
		options: { retentionDays },
	});

export default exportRecordsConfig;
