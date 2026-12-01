import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import type { Component } from "solid-js";

interface InputGridProps {
	columns: number;
	children: JSX.Element;
}

const InputGrid: Component<InputGridProps> = (props) => {
	return (
		<div
			class={classNames("grid gap-4", {
				"md:grid-cols-2": props.columns === 2,
				"md:grid-cols-2 lg:grid-cols-3": props.columns === 3,
				"md:grid-cols-2 lg:grid-cols-4": props.columns === 4,
			})}
		>
			{props.children}
		</div>
	);
};

export default InputGrid;
