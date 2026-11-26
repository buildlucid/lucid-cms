import { type Component, Index, Show } from "solid-js";

export interface SkeletonListItemsProps {
	/** With 0, one single line stands in for a card's empty note, which is as tall. @default 3 */
	count?: number;
	/** Two lines stand in for rows with a line of detail under their title. @default 1 */
	lines?: 1 | 2;
}

/** Placeholder rows for a card list, shaped like `HomeCardItem` or a two-line notification. */
const SkeletonListItems: Component<SkeletonListItemsProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Index each={Array.from({ length: Math.max(props.count ?? 3, 1) })}>
			{() => (
				<Show
					when={props.lines === 2 && props.count !== 0}
					fallback={
						<li class="flex h-9 items-center gap-2.5 px-2">
							<span class="skeleton block size-4 shrink-0 rounded-full" />
							<span class="skeleton block h-3.5 w-1/2" />
						</li>
					}
				>
					<li class="flex items-center gap-2.5 px-2 py-2">
						<span class="skeleton block size-4 shrink-0 rounded-full" />
						<span class="flex grow flex-col gap-1.5 py-0.5">
							<span class="skeleton block h-3.5 w-1/2" />
							<span class="skeleton block h-3 w-1/3" />
						</span>
					</li>
				</Show>
			)}
		</Index>
	);
};

export default SkeletonListItems;
