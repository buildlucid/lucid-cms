import type { JSX } from "@solidjs/web";
import type { PermissionRequirement } from "@types";
import { type Component, createMemo, Show } from "solid-js";
import Redirect from "@/components/Redirect/Redirect";
import userStore from "@/store/userStore/userStore";

interface PermissionGuardProps {
	permission: PermissionRequirement;
	fallback?: JSX.Element;
	children: JSX.Element;
}

/** Renders children while the reactive requirement is met; otherwise redirects home. */
const PermissionGuard: Component<PermissionGuardProps> = (props) => {
	// ----------------------------------------
	// Memos
	const hasPermission = createMemo(() =>
		userStore.get.meetsRequirement(props.permission),
	);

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

export default PermissionGuard;
