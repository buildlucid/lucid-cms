import { Dynamic, type JSX } from "@solidjs/web";
import type { AgentConversation } from "@types";
import classnames from "classnames";
import { TbOutlineCaretRight } from "solid-icons/tb";
import { type Component, createEffect, createSignal, Show } from "solid-js";
import Pill from "@/components/Pill/Pill";
import T from "@/translations";
import { getAgentLabel } from "@/utils/agent-access";

/**
 * Keeps chat actions visible while scrolling. Panel mode omits the agent name and links the title
 * to the full chat. A sub-agent's chat leads with the chat that started it.
 */
const AgentChatHeader: Component<{
	conversation?: AgentConversation;
	/** The chat that started this one, when it is a sub-agent's. Shows as loading until given. */
	parent?: Pick<AgentConversation, "id" | "title">;
	/** Shown when there is no chat to load, eg. before a new one starts. Otherwise a missing chat shows as loading. */
	emptyTitle?: string;
	/** The panel sits beside a page's own heading, so it uses a smaller inset and a second-level heading. @default "page" */
	variant?: "page" | "panel";
	actions: JSX.Element;
}> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const [displayTitle, setDisplayTitle] = createSignal("");

	// ----------------------------------------
	// Effects
	createEffect(
		() => {
			const current = props.conversation;
			return current
				? {
						id: current.id,
						title: current.title,
						titleStatus: current.titleStatus,
					}
				: undefined;
		},
		(current, old) => {
			if (!current) return;
			if (
				old?.id !== current.id ||
				current.titleStatus !== "generated" ||
				old.title === current.title ||
				window.matchMedia("(prefers-reduced-motion: reduce)").matches
			) {
				setDisplayTitle(current.title);
				return;
			}

			const next = Array.from(current.title);
			let deleting = Array.from(old.title).length;
			let typing = 0;
			const interval = window.setInterval(() => {
				if (deleting > 0) {
					deleting = Math.max(0, deleting - 4);
					setDisplayTitle(Array.from(old.title).slice(0, deleting).join(""));
					return;
				}
				typing = Math.min(next.length, typing + 2);
				setDisplayTitle(next.slice(0, typing).join(""));
				if (typing === next.length) window.clearInterval(interval);
			}, 20);
			return () => window.clearInterval(interval);
		},
	);

	// ----------------------------------------
	// Render
	return (
		<header
			class={classnames(
				"flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3",
				{ "md:px-6": props.variant !== "panel" },
			)}
		>
			<Show
				when={props.conversation}
				fallback={
					<Show
						when={props.emptyTitle}
						fallback={<span class="skeleton block h-5 w-48" />}
					>
						{(title) => (
							<Dynamic
								component={props.variant === "panel" ? "h2" : "h1"}
								class="min-w-0 truncate text-sm font-medium text-title"
							>
								{title()}
							</Dynamic>
						)}
					</Show>
				}
			>
				{(conversation) => (
					<div class="flex min-w-0 items-center gap-2.5">
						<Show when={props.variant !== "panel"}>
							<Pill size="sm" variant="neutral" class="shrink-0">
								{getAgentLabel(conversation().agentKey)}
							</Pill>
						</Show>
						<Show when={conversation().routineId}>
							<Pill
								size="sm"
								variant="primary-subtle"
								class="shrink-0 lg:hidden"
							>
								{T()("agent.routine.run")}
							</Pill>
						</Show>
						<Show
							when={
								props.variant !== "panel" && conversation().parentConversationId
							}
						>
							{(parentId) => (
								<span class="hidden min-w-0 shrink items-center gap-2.5 sm:flex">
									<Show
										when={props.parent?.id === parentId() && props.parent}
										fallback={<span class="skeleton block h-4 w-24" />}
									>
										{(parent) => (
											<a
												href={`/admin/agent/chats/${parent().id}`}
												title={parent().title}
												class="max-w-48 truncate rounded-sm text-sm text-body transition-colors hover:text-title focus-ring"
											>
												{parent().title}
											</a>
										)}
									</Show>
									<TbOutlineCaretRight
										class="shrink-0 text-sm text-muted"
										aria-hidden="true"
									/>
								</span>
							)}
						</Show>
						<Show
							when={props.variant === "panel"}
							fallback={
								<h1 class="min-w-0 truncate text-sm font-medium text-title">
									{displayTitle()}
								</h1>
							}
						>
							<h2 class="min-w-0 truncate text-sm font-medium text-title">
								<a
									href={`/admin/agent/chats/${conversation().id}`}
									title={T()("agent.panel.expand")}
									class="rounded-sm text-sm font-medium text-title transition-colors hover:text-primary-hover focus-ring"
								>
									{displayTitle()}
								</a>
							</h2>
						</Show>
					</div>
				)}
			</Show>
			<div class="flex shrink-0 items-center gap-2">{props.actions}</div>
		</header>
	);
};

export default AgentChatHeader;
