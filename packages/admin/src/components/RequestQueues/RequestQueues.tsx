import { A } from "@solidjs/router";
import type { RequestOverview } from "@types";
import classnames from "classnames";
import { type Component, For, Show } from "solid-js";
import StatusIndicator from "@/components/StatusIndicator/StatusIndicator";
import {
	countRequestQueue,
	getRequestQueueRoute,
	requestQueues,
} from "@/utils/requests";

/**
 * The open request queues as one strip of counts, each linking to its requests. Empty queues are
 * muted, so the ones holding requests stand out.
 */
const RequestQueues: Component<{
	overview: RequestOverview | undefined;
	loading?: boolean;
	/** Drops the outer frame for a strip that runs edge to edge inside a card. */
	flush?: boolean;
	class?: string;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div class={classnames("@container", props.class)}>
			<ul
				class={classnames(
					"grid grid-cols-2 gap-px overflow-hidden bg-border bg-clip-padding @lg:grid-cols-4",
					props.flush
						? "border-y border-border"
						: "rounded-md border border-border",
				)}
			>
				<For each={requestQueues}>
					{(queue) => (
						<li class="bg-card">
							<A
								href={getRequestQueueRoute(queue)}
								class="flex h-full flex-col gap-1 px-4 py-3 transition-colors hover:bg-card-hover focus-ring-inset"
							>
								<span class="flex items-center gap-2 text-xs text-muted">
									<StatusIndicator size="xs" variant={queue.indicator} />
									<span class="truncate">{queue.label()}</span>
								</span>
								<Show
									when={!props.loading && props.overview}
									fallback={<span class="text-2xl text-muted">-</span>}
								>
									{(overview) => (
										<span
											class={classnames(
												"text-2xl tabular-nums",
												countRequestQueue(overview(), queue) > 0
													? "text-title"
													: "text-muted",
											)}
										>
											{countRequestQueue(overview(), queue)}
										</span>
									)}
								</Show>
							</A>
						</li>
					)}
				</For>
			</ul>
		</div>
	);
};

export default RequestQueues;
