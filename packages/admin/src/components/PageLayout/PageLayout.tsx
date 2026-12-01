import type { JSX } from "@solidjs/web";
import classnames from "classnames";
import { type Component, Show } from "solid-js";
import { PageLayoutCorners } from "./parts/PageLayoutCorners";

export interface PageLayoutRootProps {
	class?: string;
	children?: JSX.Element;
}

export interface PageLayoutHeaderProps {
	title?: string;
	description?: string;
	/** Shows title and description skeletons while loading. */
	loading?: boolean;
	actions?: JSX.Element;
	/** Shown under the title, such as tabs or a toolbar. */
	children?: JSX.Element;
	class?: string;
}

export interface PageLayoutBodyProps {
	/** @default "none" */
	padding?: "none" | "sm" | "md";
	class?: string;
	children?: JSX.Element;
}

/**
 * The layout for a page, with a header and a body.
 *
 * @example
 * ```tsx
 * import { Button, PageLayout } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<PageLayout.Root>
 * 		<PageLayout.Header
 * 			title={t("redirects.title")}
 * 			description={t("redirects.description")}
 * 			actions={<Button size="sm" onClick={openCreate}>{t("common.create")}</Button>}
 * 		/>
 * 		<PageLayout.Body padding="md">
 * 			<RedirectsTable />
 * 		</PageLayout.Body>
 * 	</PageLayout.Root>
 * );
 * ```
 */
const PageLayoutRoot: Component<PageLayoutRootProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div
			data-page-layout-root
			class={classnames(
				"flex flex-col min-h-[calc(100vh-15px)] md:min-h-[calc(100vh-(--spacing(8)))] md:mb-4 border-t md:border-t-0 border-x border-border rounded-t-xl [--page-layout-sticky-top:0px] [--page-layout-sticky-bottom:0px] md:[--page-layout-sticky-top:calc(--spacing(4)+1px)] md:[--page-layout-sticky-bottom:calc(--spacing(4)+1px)]",
				props.class,
			)}
		>
			<PageLayoutCorners position="top" />
			<div class="flex grow flex-col overflow-x-clip">{props.children}</div>
			<PageLayoutCorners position="bottom" />
		</div>
	);
};

const PageLayoutHeader: Component<PageLayoutHeaderProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div
			data-page-layout-header
			class={classnames(
				"rounded-t-xl bg-background border-b border-border",
				props.class,
			)}
		>
			<div
				class={classnames(
					"flex flex-col md:flex-row md:justify-between items-start gap-x-8 gap-y-4 px-4 md:px-6 pt-4 md:pt-5 pb-4 rounded-t-xl",
					{
						"md:pb-5": !props.children,
					},
				)}
			>
				<div
					class="w-full min-w-0 md:grow"
					aria-busy={props.loading ? "true" : undefined}
				>
					<Show
						when={!props.loading}
						fallback={
							<>
								<div class="text-base" aria-hidden="true">
									<span class="skeleton block w-40">&nbsp;</span>
								</div>
								<p class="mt-0.5 max-w-3xl text-sm" aria-hidden="true">
									<span class="skeleton block w-full max-w-80">&nbsp;</span>
								</p>
							</>
						}
					>
						<Show when={props.title}>
							<h1 class="text-base">{props.title}</h1>
						</Show>
						<Show when={props.description}>
							<p class="mt-0.5 max-w-3xl text-sm text-muted">
								{props.description}
							</p>
						</Show>
					</Show>
				</div>
				<Show when={props.actions}>
					<div class="flex w-full items-center justify-end gap-2.5 md:w-auto md:shrink-0">
						{props.actions}
					</div>
				</Show>
			</div>
			{props.children}
		</div>
	);
};

const PageLayoutBody: Component<PageLayoutBodyProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div
			data-page-layout-body
			class={classnames(
				"flex grow flex-col justify-between bg-background",
				{
					"p-4": props.padding === "sm",
					"p-4 md:p-6": props.padding === "md",
				},
				props.class,
			)}
		>
			{props.children}
		</div>
	);
};

const PageLayout = {
	Root: PageLayoutRoot,
	Header: PageLayoutHeader,
	Body: PageLayoutBody,
};

export default PageLayout;
