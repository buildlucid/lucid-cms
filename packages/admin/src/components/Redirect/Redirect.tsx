import { useNavigate } from "@solidjs/router";
import { type Component, onSettled } from "solid-js";

/** Replaces the current history entry with `href` once rendered. */
const Redirect: Component<{ href: string }> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const navigate = useNavigate();

	// ----------------------------------------
	// Effects
	onSettled(() => {
		navigate(props.href, { replace: true });
	});

	// ----------------------------------------
	// Render
	return null;
};

export default Redirect;
