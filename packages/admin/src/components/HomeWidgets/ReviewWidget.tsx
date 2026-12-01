import classnames from "classnames";
import {
	type Component,
	createEffect,
	createMemo,
	For,
	Match,
	Show,
	Switch,
} from "solid-js";
import HomeCard from "@/components/HomeCard/HomeCard";
import HomeCardItem from "@/components/HomeCardItem/HomeCardItem";
import type { HomeWidgetSize } from "@/components/HomeWidgets/types";
import RequestQueues from "@/components/RequestQueues/RequestQueues";
import SkeletonListItems from "@/components/SkeletonListItems/SkeletonListItems";
import StatusIndicator from "@/components/StatusIndicator/StatusIndicator";
import api from "@/services/api";
import T from "@/translations";
import dateHelpers from "@/utils/date-helpers";
import homeMemory from "@/utils/home-memory";
import { getRequestState, requestStates, requestTypes } from "@/utils/requests";
import { getRequestRoute } from "@/utils/route-helpers";

const widgetKey = "lucid.review";

/** Shows queue counts and open requests the user reviews or created. Hides the list when empty. */
const ReviewWidget: Component<{ size: HomeWidgetSize }> = () => {
	// ----------------------------------------
	// State & Hooks
	const loadingCount = homeMemory.rows(widgetKey) ?? 3;

	// ----------------------------------------
	// Queries
	const overview = api.requests.useGetOverview({ queryParams: {} });
	const requests = api.requests.useGetMultiple({
		queryParams: {
			filters: {
				status: () => "open",
				involvesMe: () => "1",
			},
			perPage: 5,
		},
	});

	// ----------------------------------------
	// Memos
	const showRequests = createMemo(() =>
		requests.isLoading
			? loadingCount > 0
			: requests.isError || (requests.data?.data.length ?? 0) > 0,
	);

	// ----------------------------------------
	// Effects
	createEffect(
		() => (requests.isSuccess ? requests.data.data.length : undefined),
		(count) => {
			if (count !== undefined) homeMemory.rememberRows(widgetKey, count);
		},
	);

	// ----------------------------------------
	// Render
	return (
		<HomeCard
			title={T()("home.widget.review.label")}
			href="/admin/review"
			padding="none"
		>
			<RequestQueues
				flush
				overview={overview.data?.data}
				loading={overview.isLoading}
				class={classnames("mt-1", { "-mb-px": !showRequests() })}
			/>
			<Show when={showRequests()}>
				<div class="px-2 pt-3 pb-2">
					<h3 class="mb-1 px-2 text-xs font-normal text-muted">
						{T()("home.widget.review.mine")}
					</h3>
					<Switch
						fallback={
							<ul class="flex flex-col">
								<For each={requests.data?.data}>
									{(request) => (
										<li>
											<HomeCardItem
												href={getRequestRoute({ requestId: request.id })}
												title={request.title}
												description={requestTypes[request.type].label()}
												icon={
													<StatusIndicator
														variant={
															requestStates[getRequestState(request)].indicator
														}
														label={requestStates[
															getRequestState(request)
														].label()}
													/>
												}
												meta={dateHelpers.formatRelativeDate(request.updatedAt)}
											/>
										</li>
									)}
								</For>
							</ul>
						}
					>
						<Match when={requests.isLoading}>
							<ul class="flex flex-col">
								<SkeletonListItems count={loadingCount} />
							</ul>
						</Match>
						<Match when={requests.isError}>
							<p class="flex min-h-9 items-center px-2 text-sm text-muted">
								{T()("home.widget.review.error")}
							</p>
						</Match>
					</Switch>
				</div>
			</Show>
		</HomeCard>
	);
};

export default ReviewWidget;
