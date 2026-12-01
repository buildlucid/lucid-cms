import classNames from "classnames";
import { type Component, createMemo, Show } from "solid-js";

const INFINITY_SYMBOL = "\u221e";

const RelationCount: Component<{
	count: number;
	min?: number;
	max?: number;
	/** Shows the count against its limit, ∞ without a maximum, even when there's no minimum or maximum. */
	showLimit?: boolean;
	class?: string;
}> = (props) => {
	// ----------------------------------------
	// Memos
	const min = createMemo<number | null>(() =>
		typeof props.min === "number" ? props.min : null,
	);
	const max = createMemo<number | null>(() =>
		typeof props.max === "number" ? props.max : null,
	);
	const hasMin = createMemo(() => min() !== null);
	const hasMax = createMemo(() => max() !== null);
	const isInvalidMin = createMemo(() => {
		const minValue = min();
		return minValue !== null && props.count < minValue;
	});
	const isAtMax = createMemo(() => {
		const maxValue = max();
		return maxValue !== null && props.count >= maxValue;
	});

	// ----------------------------------------
	// Render
	return (
		<Show
			when={props.showLimit || hasMin() || hasMax()}
			fallback={<span class={props.class}>{props.count}</span>}
		>
			<span
				class={classNames(props.class, {
					"text-danger": isInvalidMin() || isAtMax(),
				})}
			>
				{props.count}/{max() ?? INFINITY_SYMBOL}
			</span>
		</Show>
	);
};

export default RelationCount;
