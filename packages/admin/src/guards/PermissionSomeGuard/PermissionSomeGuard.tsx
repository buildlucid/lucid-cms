import type { JSX } from "@solidjs/web";
import type { Permission } from "@types";
import { type Component, createMemo, Show } from "solid-js";
import Redirect from "@/components/Redirect/Redirect";
import userStore from "@/store/userStore/userStore";

interface PermissionSomeGuardProps {
	permission: Permission | Permission[];
	fallback?: JSX.Element;
	children: JSX.Element;
}

const PermissionSomeGuard: Component<PermissionSomeGuardProps> = (props) => {
	// ----------------------------------------
	// Memos
	const hasPermission = createMemo(() => {
		const requirements = Array.isArray(props.permission)
			? props.permission
			: [props.permission];

		return userStore.get.hasPermission(requirements).some;
	});

	// ----------------------------------------
	// Render
	return (
		<Show
			when={hasPermission()}
			fallback={props.fallback ?? <Redirect href="/admin" />}
		>
			{props.children}
		</Show>
	);
};

export default PermissionSomeGuard;
