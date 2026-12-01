import { DropdownMenu as KobalteMenu } from "@kobalte/core/dropdown-menu";
import { useInRouter, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { type Component, Show } from "solid-js";
import {
	type MenuItemVariant,
	menuItemClasses,
} from "@/components/Menu/itemClasses";
import { adminLinkPath, isModifiedClick } from "@/utils/navigation";

export interface MenuItemProps {
	onSelect?: () => void;
	/** Called when the pointer or keyboard highlights the item. */
	onHighlight?: () => void;
	/** Renders the item as a link. */
	href?: string;
	target?: "_blank" | "_self";
	rel?: string;
	icon?: JSX.Element;
	/** Content shown at the end of the item, such as a shortcut. */
	end?: JSX.Element;
	/** Pulses an overlay over the item while its action runs. */
	loading?: boolean;
	variant?: MenuItemVariant;
	disabled?: boolean;
	/** Looks disabled but can still be selected, so `onSelect` can explain why. */
	unavailable?: boolean;
	/** Highlights the item as the current choice. */
	selected?: boolean;
	/** @default true */
	closeOnSelect?: boolean;
	/** Text used for typeahead when the children are not plain text. */
	textValue?: string;
	class?: string;
	children: JSX.Element;
}

/** A menu item. */
const MenuItem: Component<MenuItemProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const navigate = useInRouter() ? useNavigate() : undefined;
	let closesWhenChosen: boolean | undefined;

	// ----------------------------------------
	// Functions
	const closes = () =>
		closesWhenChosen ??
		(props.closeOnSelect !== false && props.unavailable !== true);
	const select = () => {
		closesWhenChosen = closes();
		props.onSelect?.();
		queueMicrotask(() => {
			closesWhenChosen = undefined;
		});
	};
	//* Stop the click before row handlers or router delegation see it.
	const followLink = (event: MouseEvent) => {
		event.stopPropagation();
		if (props.disabled || props.unavailable) {
			event.preventDefault();
			return;
		}
		const path = props.href ? adminLinkPath(props.href) : undefined;
		if (!navigate || props.target || isModifiedClick(event) || !path) return;
		event.preventDefault();
		navigate(path);
	};

	// ----------------------------------------
	// Render
	const body = () => (
		<>
			<Show when={props.icon}>{props.icon}</Show>
			<span class="line-clamp-1 flex-1">{props.children}</span>
			<Show when={props.end}>{props.end}</Show>
			<Show when={props.loading}>
				<span class="loading-overlay" aria-hidden="true" />
			</Show>
		</>
	);

	//* aria-disabled replaces the one Kobalte sets for disabled items, so it covers them too
	return (
		<Show
			when={props.href !== undefined}
			fallback={
				<KobalteMenu.Item
					data-menu-row
					data-menu-item
					textValue={props.textValue}
					disabled={props.disabled}
					aria-disabled={
						props.disabled || props.unavailable ? "true" : undefined
					}
					aria-busy={props.loading ? "true" : undefined}
					closeOnSelect={closes()}
					onSelect={select}
					onFocus={() => props.onHighlight?.()}
					onClick={(event) => event.stopPropagation()}
					class={menuItemClasses(props)}
				>
					{body()}
				</KobalteMenu.Item>
			}
		>
			<KobalteMenu.Item
				as="a"
				data-menu-row
				data-menu-item
				href={props.href ?? "/"}
				target={props.target}
				rel={props.rel}
				textValue={props.textValue}
				disabled={props.disabled}
				aria-disabled={props.disabled || props.unavailable ? "true" : undefined}
				aria-busy={props.loading ? "true" : undefined}
				closeOnSelect={closes()}
				onSelect={select}
				onFocus={() => props.onHighlight?.()}
				onClick={followLink}
				class={menuItemClasses(props)}
			>
				{body()}
			</KobalteMenu.Item>
		</Show>
	);
};

export default MenuItem;
