import { A } from "@solidjs/router";
import classnames from "classnames";
import { type Component, type JSXElement, Show } from "solid-js";
import { Dynamic } from "solid-js/web";

export interface HomeCardItemProps {
	title: string;
	/** Quieter text after the title, which is cut short first when the row runs out of room. */
	description?: string;
	/** A small visual before the text, such as an icon or a status dot. */
	icon?: JSXElement;
	/** Shown at the end of the row, such as a time or status. */
	meta?: JSXElement;
	/** Renders a link when set, or a button otherwise. */
	href?: string;
	onClick?: () => void;
	class?: string;
}

/**
 * A one-line HomeCard list row with a title and optional description, leading visual and trailing detail.
 *
 * @example
 * ```tsx
 * import { HomeCardItem, DateText } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<HomeCardItem
 * 		title={report.title}
 * 		description={t("reports.item.description", { author: report.author })}
 * 		meta={<DateText date={report.createdAt} />}
 * 		href={adminHref(`reports/${report.id}`)}
 * 	/>
 * );
 * ```
 */
const HomeCardItem: Component<HomeCardItemProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Dynamic
			component={props.href ? A : "button"}
			data-home-card-item
			href={props.href}
			type={props.href ? undefined : "button"}
			onClick={props.onClick}
			class={classnames(
				"group flex h-9 w-full min-w-0 items-center gap-2.5 rounded-md px-2 text-start transition-colors hover:bg-card-hover focus-ring",
				props.class,
			)}
		>
			<Show when={props.icon}>
				<span class="flex w-4 shrink-0 items-center justify-center text-icon transition-colors group-hover:text-title">
					{props.icon}
				</span>
			</Show>
			<span class="min-w-0 flex-1 truncate text-sm text-title">
				{props.title}
				<Show when={props.description}>
					<span class="ms-2 text-xs text-muted">{props.description}</span>
				</Show>
			</span>
			<Show when={props.meta}>
				<span class="flex shrink-0 items-center text-xs text-muted">
					{props.meta}
				</span>
			</Show>
		</Dynamic>
	);
};

export default HomeCardItem;
