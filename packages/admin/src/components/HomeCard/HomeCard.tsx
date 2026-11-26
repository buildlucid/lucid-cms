import { A } from "@solidjs/router";
import classnames from "classnames";
import { TbOutlineChevronRight } from "solid-icons/tb";
import {
	type Component,
	createUniqueId,
	type JSXElement,
	Show,
} from "solid-js";
import T from "@/translations";

export interface HomeCardProps {
	title: string;
	description?: string;
	/** Shown as a badge beside the title when above zero. */
	count?: number;
	/** Makes the title a link to the full page behind the card. */
	href?: string;
	/** Replaces the "View all" hint shown when hovering the title link. */
	linkLabel?: string;
	/** Shown at the end of the header. */
	actions?: JSXElement;
	/** Shown under the content, divided from it. */
	footer?: JSXElement;
	/** @default "sm" */
	padding?: "none" | "sm" | "md";
	class?: string;
	children?: JSXElement;
}

/**
 * A Home overview card that fills its grid cell. Its title links to the full page when `href` is set.
 *
 * @example
 * ```tsx
 * import { HomeCard, HomeCardItem } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<HomeCard title={t("reports.title")} href={adminHref("reports")}>
 * 		<ul>
 * 			<li>
 * 				<HomeCardItem title={t("reports.weekly")} href={adminHref("reports/weekly")} />
 * 			</li>
 * 		</ul>
 * 	</HomeCard>
 * );
 * ```
 */
const HomeCard: Component<HomeCardProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const titleId = createUniqueId();

	// ----------------------------------------
	// Render
	return (
		<section
			data-home-card
			aria-labelledby={titleId}
			class={classnames(
				"flex h-full min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card",
				props.class,
			)}
		>
			{/* the title's line adds room of its own, so the top inset is less than the side one to look the same */}
			<header class="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
				<div class="flex min-w-0 items-center gap-2">
					<h2
						id={titleId}
						class="min-w-0 truncate text-sm font-medium text-title"
					>
						<Show when={props.href} fallback={props.title}>
							{(href) => (
								<A
									href={href()}
									title={props.linkLabel ?? T()("common.view.all")}
									class="group/title inline-flex max-w-full items-center gap-1 rounded-sm align-top font-medium text-title hover:text-title focus-ring"
								>
									<span class="truncate">{props.title}</span>
									<TbOutlineChevronRight
										size={10}
										class="shrink-0 text-muted transition-[translate,color] group-hover/title:translate-x-0.5 group-hover/title:text-title rtl:rotate-180 rtl:group-hover/title:-translate-x-0.5"
									/>
								</A>
							)}
						</Show>
					</h2>
					<Show when={(props.count ?? 0) > 0}>
						<span class="rounded-full bg-primary-low px-1.5 text-2xs leading-4 tabular-nums text-primary-low-foreground">
							{props.count}
						</span>
					</Show>
				</div>
				<Show when={props.actions}>
					<div class="flex shrink-0 items-center gap-2">{props.actions}</div>
				</Show>
			</header>
			<Show when={props.description}>
				<p class="-mt-0.5 px-4 pb-1 text-xs text-body">{props.description}</p>
			</Show>
			<div
				class={classnames("flex grow flex-col", {
					"px-2 pb-2": (props.padding ?? "sm") === "sm",
					"px-4 pt-1 pb-4": props.padding === "md",
				})}
			>
				{props.children}
			</div>
			<Show when={props.footer}>
				<div class="border-t border-border px-4 py-2.5">{props.footer}</div>
			</Show>
		</section>
	);
};

export default HomeCard;
