import { defineAdminSlot } from "@lucidcms/core";
import {
	COMPONENTS_MODULE,
	FORMS_COLLECTION_KEY,
	PLUGIN_KEY,
} from "../../../constants.js";

/**
 * Shows recipients of plugin-wide form emails in the sidebar. Fetches them at runtime to keep
 * them out of public admin scripts.
 */
const pluginEmailsConfig = () =>
	defineAdminSlot({
		key: `${PLUGIN_KEY}:plugin-emails`,
		slot: "document.sidebar",
		match: { collection: FORMS_COLLECTION_KEY },
		position: { before: "details" },
		component: { module: COMPONENTS_MODULE, export: "PluginEmails" },
	});

export default pluginEmailsConfig;
