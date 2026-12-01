import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { createMemo, Show } from "solid-js";
import Tabs, { type TabsItem } from "@/components/Tabs/Tabs";
import T from "@/translations";

export interface DrawerTabItem<TValue extends string = string> {
	value: TValue;
	label: string;
	/** Shows the invalid style, such as when a field in the tab has errors. */
	invalid?: boolean;
	/** @default true */
	show?: boolean;
}

export interface DrawerTabsProps<TValue extends string = string> {
	items: DrawerTabItem<TValue>[];
	value: TValue;
	onChange: (_value: NoInfer<TValue>) => void;
	class?: string;
}

/** Scrollable drawer tabs with arrow-key navigation. */
export const DrawerTabs = <TValue extends string>(
	props: DrawerTabsProps<TValue>,
): JSX.Element => {
	// ----------------------------------
	// Memos
	const items = createMemo<TabsItem<TValue>[]>(() =>
		props.items.map((item) => ({
			value: item.value,
			show: item.show,
			invalid: item.invalid,
			label: (
				<>
					{item.label}
					<Show when={item.invalid}>
						<span class="sr-only">{T()("common.errors")}</span>
					</Show>
				</>
			),
		})),
	);

	// ----------------------------------
	// Render
	return (
		<Tabs.Root
			items={items()}
			value={props.value}
			onChange={props.onChange}
			variant="underline"
			class={classNames("mt-3", props.class)}
		/>
	);
};
