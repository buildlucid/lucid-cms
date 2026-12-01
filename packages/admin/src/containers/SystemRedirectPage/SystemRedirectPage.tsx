import { type Component, createMemo } from "solid-js";
import Redirect from "@/components/Redirect/Redirect";
import { Permissions } from "@/constants/permissions";
import userStore from "@/store/userStore/userStore";

const SystemRedirectPage: Component = () => {
	// ----------------------------------
	// Memos
	const href = createMemo(() => {
		if (userStore.get.hasPermission([Permissions.SettingsRead]).all) {
			return "/admin/system/operations";
		}

		if (userStore.get.hasPermission([Permissions.IntegrationsRead]).all) {
			return "/admin/system/integrations";
		}

		if (userStore.get.hasPermission([Permissions.ConnectionUpdate]).all) {
			return "/admin/system/integrations";
		}

		if (userStore.get.hasPermission([Permissions.JobsRead]).all) {
			return "/admin/system/jobs";
		}

		return "/admin";
	});

	// ----------------------------------
	// Render
	return <Redirect href={href()} />;
};

export default SystemRedirectPage;
