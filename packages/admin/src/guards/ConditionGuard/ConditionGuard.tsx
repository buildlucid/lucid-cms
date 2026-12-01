import type { JSX } from "@solidjs/web";
import { type Component, createMemo, Show } from "solid-js";
import Redirect from "@/components/Redirect/Redirect";

type GuardValue<T> = T | (() => T);

const resolveGuardValue = <T,>(value: GuardValue<T>) => {
	return typeof value === "function" ? (value as () => T)() : value;
};

const ConditionGuard: Component<{
	condition: GuardValue<boolean>;
	redirect: GuardValue<string>;
	fallback?: JSX.Element;
	children: JSX.Element;
}> = (props) => {
	// ----------------------------------------
	// Memos
	const condition = createMemo(() => resolveGuardValue(props.condition));
	const redirect = createMemo(() => resolveGuardValue(props.redirect));

	// ----------------------------------------
	// Render
	return (
		<Show
			when={condition()}
			fallback={props.fallback ?? <Redirect href={redirect()} />}
		>
			{props.children}
		</Show>
	);
};

export default ConditionGuard;
