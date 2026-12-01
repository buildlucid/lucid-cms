import { Collapsible } from "@kobalte/core/collapsible";
import type { JSX } from "@solidjs/web";
import classNames from "classnames";
import { TbOutlineChevronRight } from "solid-icons/tb";
import { type Component, children, createMemo, Show } from "solid-js";
import useUserPreference from "@/hooks/useUserPreference/useUserPreference";
import userPreferencesStore from "@/store/userPreferencesStore/userPreferencesStore";
import T from "@/translations";

/**
 * Collapsible navigation group with open state saved per user by `id`.
 * Built-in sections use `lucid:` IDs to avoid collisions with custom groups.
 */
export const NavigationSection: Component<{
	id: string;
	title: string;
	/** Whether the current page belongs to this section. */
	active?: boolean;
	capitalize?: boolean;
	/** Keep the heading when the section has one link. */
	keepTitle?: boolean;
	/** Whether the section starts open, until the user changes it. @default true */
	defaultOpen?: boolean;
	children: JSX.Element;
}> = (props) => {
	// ----------------------------------
	// State & Hooks
	const [open, setOpen] = useUserPreference({
		value: () => userPreferencesStore.getNavigationGroupOpen(props.id),
		setValue: (value) =>
			userPreferencesStore.setNavigationGroupOpen(props.id, value),
		defaultValue: () => props.defaultOpen ?? true,
	});
	//* links hide themselves by permission, so the ones that rendered are counted
	const links = children(() => props.children);

	// ----------------------------------
	// Memos
	const single = createMemo(
		() => !props.keepTitle && links.toArray().length === 1,
	);

	// ----------------------------------
	// Render
	return (
		<Show
			when={!single()}
			fallback={
				//* lone links that follow each other sit together as one group
				<ul
					data-navigation-single
					class="mt-4 [[data-navigation-single]+&]:mt-0.5"
				>
					{links()}
				</ul>
			}
		>
			<Collapsible open={open()} onOpenChange={setOpen} class="mt-4">
				<Collapsible.Trigger
					class={classNames(
						"group flex h-7 w-full items-center gap-2 rounded-md px-2 text-start text-xs font-medium transition-colors hover:text-title focus-ring",
						props.active && !open() ? "text-title" : "text-body",
					)}
				>
					<span
						class={classNames("min-w-0 flex-1 truncate", {
							capitalize: props.capitalize,
						})}
					>
						{props.title}
					</span>
					<Show when={props.active && !open()}>
						<span class="size-1.5 shrink-0 rounded-full bg-primary">
							<span class="sr-only">{T()("navigation.section.current")}</span>
						</span>
					</Show>
					<TbOutlineChevronRight
						class={classNames(
							"size-2.5 shrink-0 text-icon transition-[transform,opacity] duration-200",
							open()
								? "rotate-90 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-visible:opacity-100"
								: "rtl:rotate-180",
						)}
					/>
				</Collapsible.Trigger>
				<Collapsible.Content class="collapsible-content">
					<ul class="mt-1">{links()}</ul>
				</Collapsible.Content>
			</Collapsible>
		</Show>
	);
};
