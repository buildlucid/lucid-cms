import { defineAdminSlot } from "@lucidcms/core";
import {
	ADAPTER_KEY,
	COMPONENTS_MODULE,
	PLUGIN_KEY,
} from "../../../constants.js";

const turnstileWidgetConfig = () =>
	defineAdminSlot({
		key: `${PLUGIN_KEY}:widget`,
		slot: "captcha.widget",
		match: { adapter: ADAPTER_KEY },
		component: { module: COMPONENTS_MODULE, export: "TurnstileWidget" },
	});

export default turnstileWidgetConfig;
