import { useQueryClient } from "@tanstack/solid-query";
import {
	TbOutlineCalendar,
	TbOutlineId,
	TbOutlineKey,
	TbOutlineLetterT,
} from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createMemo,
	createSignal,
	For,
	Show,
} from "solid-js";
import Button from "@/components/Button/Button";
import CardState from "@/components/CardState/CardState";
import CopyApiKeyModal from "@/components/CopyApiKeyModal/CopyApiKeyModal";
import DeleteIntegrationModal from "@/components/DeleteIntegrationModal/DeleteIntegrationModal";
import InfoRow from "@/components/InfoRow/InfoRow";
import IntegrationTableRow from "@/components/IntegrationTableRow/IntegrationTableRow";
import { OAuthClientsList } from "@/components/OAuthClientsList/OAuthClientsList";
import { OAuthConnectionsList } from "@/components/OAuthConnectionsList/OAuthConnectionsList";
import Pagination from "@/components/Pagination/Pagination";
import QueryBoundary from "@/components/QueryBoundary/QueryBoundary";
import QueryToolbar from "@/components/QueryToolbar/QueryToolbar";
import RegenerateApiKeyModal from "@/components/RegenerateApiKeyModal/RegenerateApiKeyModal";
import Table from "@/components/Table/Table";
import UpsertIntegrationDrawer from "@/components/UpsertIntegrationDrawer/UpsertIntegrationDrawer";
import { Permissions } from "@/constants/permissions";
import type { QueryStateResponse } from "@/hooks/useQueryState/useQueryState";
import useRowTarget from "@/hooks/useRowTarget/useRowTarget";
import api from "@/services/api";
import { queryKeys } from "@/services/query-keys";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";
import helpers from "@/utils/helpers";

export const IntegrationsList: Component<{
	state: {
		searchParams: QueryStateResponse;
		openCreateIntegrationPanel: Accessor<boolean>;
		setOpenCreateIntegrationPanel: (state: boolean) => void;
	};
}> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const queryClient = useQueryClient();
	const rowTarget = useRowTarget({
		triggers: {
			delete: false,
			regenerateApiKey: false,
			update: false,
		},
	});
	const [getApiKey, setApiKey] = createSignal<string | undefined>();
	const [getOpenCopyApiKey, setOpenCopyApiKey] = createSignal(false);

	// ----------------------------------------
	// Queries
	const integrations = api.integrations.useGetAll({
		queryParams: {
			queryString: props.state.searchParams.queryString,
		},
		enabled: () => props.state.searchParams.ready(),
	});
	const scopes = api.integrations.useGetScopes({
		queryParams: {},
		enabled: () =>
			userStore.get.hasPermission([Permissions.IntegrationsRead]).all,
	});

	// ----------------------------------------
	// Memos
	const canReadIntegrations = createMemo(
		() => userStore.get.hasPermission([Permissions.IntegrationsRead]).all,
	);
	const hasCreatePermission = createMemo(() => {
		return userStore.get.hasPermission([Permissions.IntegrationsCreate]).all;
	});
	const showingState = createMemo(
		() => integrations.isLoadingError || integrations.data?.data.length === 0,
	);
	const showToolbar = createMemo(
		() => !showingState() || !props.state.searchParams.filtersAreDefault(),
	);
	const scopeOptions = createMemo(() => {
		return (scopes.data?.data ?? []).flatMap((group) =>
			group.scopes.map((scope) => {
				const groupLabel = helpers.getLocaleValue({
					value: group.details.label,
				});
				const scopeLabel = helpers.getLocaleValue({
					value: scope.details.label,
				});

				return {
					value: scope.key,
					label: T()("integrations.scopes.option.label", {
						group: groupLabel,
						scope: scopeLabel,
					}),
				};
			}),
		);
	});

	// ----------------------------------------
	// Render
	return (
		<div class="flex-1 h-full p-4 md:p-6">
			<Show when={canReadIntegrations()}>
				{/* API Key Integrations */}
				<InfoRow.Root
					title={T()("integrations.api.keys.title")}
					description={T()("integrations.api.keys.description")}
					aside={
						hasCreatePermission() ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => props.state.setOpenCreateIntegrationPanel(true)}
							>
								{T()("integrations.create.action")}
							</Button>
						) : undefined
					}
				>
					{/* the query toolbar sits above the card, which holds only the table and pagination */}
					<div class="flex flex-col gap-3">
						{/* nothing to filter until there are integrations or filters are set */}
						<Show when={showToolbar()}>
							<QueryToolbar
								queryState={props.state.searchParams}
								onRefresh={() => {
									queryClient.invalidateQueries({
										queryKey: queryKeys.integrations.list(),
									});
								}}
								filterSubject={T()("integrations.manage.title")}
								filterFields={[
									{
										label: T()("common.name"),
										key: "name",
										type: "text",
									},
									{
										label: T()("common.key"),
										key: "key",
										type: "text",
									},
									{
										label: T()("common.description"),
										key: "description",
										type: "text",
									},
									{
										label: T()("common.status.active"),
										key: "enabled",
										type: "checkbox",
										trueLabel: T()("common.status.active"),
										falseLabel: T()("common.status.inactive"),
									},
									{
										label: T()("common.scopes"),
										key: "scope",
										type: "select",
										options: scopeOptions(),
										operators: ["="],
									},
									{
										label: T()("common.last.used.at"),
										key: "lastUsedAt",
										type: "datetime",
									},
									{
										label: T()("common.expires.at"),
										key: "expiresAt",
										type: "datetime",
									},
									{
										label: T()("integrations.last.used.ip"),
										key: "lastUsedIp",
										type: "text",
									},
									{
										label: T()("common.created.at"),
										key: "createdAt",
										type: "datetime",
									},
									{
										label: T()("common.updated.at"),
										key: "updatedAt",
										type: "datetime",
									},
								]}
								sorts={[
									{
										label: T()("common.name"),
										key: "name",
									},
									{
										label: T()("common.description"),
										key: "description",
									},
									{
										label: T()("common.status.active"),
										key: "enabled",
									},
									{
										label: T()("common.created.at"),
										key: "createdAt",
									},
								]}
								perPage
								padding="none"
							/>
						</Show>
						<InfoRow.Content padding="none">
							<QueryBoundary
								appearance="contained"
								error={integrations.isLoadingError}
								onRetry={() => integrations.refetch()}
								empty={integrations.data?.data.length === 0}
								queryState={props.state.searchParams}
								emptyFallback={
									<CardState
										icon={<TbOutlineKey />}
										title={T()("integrations.api.keys.empty.title")}
										description={T()("integrations.api.keys.empty.description")}
									/>
								}
							>
								<Table.Root
									id="integrations.list"
									rowCount={integrations.data?.data.length || 0}
									queryState={props.state.searchParams}
									columns={[
										{
											label: T()("common.status"),
											key: "enabled",
											icon: <TbOutlineLetterT />,
											sortable: true,
										},
										{
											label: T()("common.name"),
											key: "name",
											icon: <TbOutlineLetterT />,
											sortable: true,
										},
										{
											label: T()("common.key"),
											key: "key",
											icon: <TbOutlineId />,
										},
										{
											label: T()("common.description"),
											key: "description",
											icon: <TbOutlineLetterT />,
											sortable: true,
										},
										{
											label: T()("common.last.used.at"),
											key: "lastUsed",
											icon: <TbOutlineCalendar />,
											minWidth: 280,
										},
										{
											label: T()("common.expires.at"),
											key: "expiresAt",
											icon: <TbOutlineCalendar />,
										},
										{
											label: T()("common.created.at"),
											key: "createdAt",
											icon: <TbOutlineCalendar />,
											sortable: true,
										},
										{
											label: T()("common.updated.at"),
											key: "updatedAt",
											icon: <TbOutlineCalendar />,
										},
									]}
									loading={integrations.isLoading}
									stale={integrations.isPlaceholderData}
									padding="sm"
									variant="contained"
									class="border-y-0"
								>
									<For keyed={false} each={integrations.data?.data || []}>
										{(integration, i) => (
											<IntegrationTableRow
												index={i}
												integration={integration()}
												rowTarget={rowTarget}
											/>
										)}
									</For>
								</Table.Root>
							</QueryBoundary>
							<Pagination
								queryState={props.state.searchParams}
								pagination={integrations.data?.pagination}
								loading={integrations.isLoading}
								variant="footer"
								padding="sm"
								hideWhenEmpty
							/>
						</InfoRow.Content>
					</div>
				</InfoRow.Root>

				{/* OAuth Applications */}
				<OAuthClientsList
					createPermission={Permissions.IntegrationsCreate}
					canUpdate={
						userStore.get.hasPermission([Permissions.IntegrationsUpdate]).all
					}
					canDelete={
						userStore.get.hasPermission([Permissions.IntegrationsDelete]).all
					}
					canRegenerate={
						userStore.get.hasPermission([Permissions.IntegrationsRegenerate])
							.all
					}
				/>

				{/* OAuth Connections */}
				<InfoRow.Root
					title={T()("oauth.connections.manage.title")}
					description={T()("oauth.connections.manage.description")}
				>
					<InfoRow.Content padding="none">
						<OAuthConnectionsList
							owner={{ type: "system" }}
							variant="rows"
							canUpdate={
								userStore.get.hasPermission([Permissions.IntegrationsUpdate])
									.all
							}
							canRevoke={
								userStore.get.hasPermission([Permissions.IntegrationsDelete])
									.all
							}
						/>
					</InfoRow.Content>
				</InfoRow.Root>
			</Show>

			{/* Panels & Modals */}
			<DeleteIntegrationModal
				id={rowTarget.getTargetId}
				services={api.integrations}
				state={{
					open: rowTarget.getTriggers().delete,
					setOpen: (state: boolean) => {
						rowTarget.setTrigger("delete", state);
					},
				}}
			/>
			<UpsertIntegrationDrawer
				services={api.integrations}
				state={{
					open: props.state.openCreateIntegrationPanel(),
					setOpen: props.state.setOpenCreateIntegrationPanel,
				}}
				callbacks={{
					onCreateSuccess: (key) => {
						setApiKey(key);
						setOpenCopyApiKey(true);
					},
				}}
			/>
			<UpsertIntegrationDrawer
				id={rowTarget.getTargetId}
				services={api.integrations}
				state={{
					open: rowTarget.getTriggers().update,
					setOpen: (state: boolean) => {
						rowTarget.setTrigger("update", state);
					},
				}}
			/>
			<CopyApiKeyModal
				apiKey={getApiKey()}
				state={{
					open: getOpenCopyApiKey(),
					setOpen: (state: boolean) => {
						setOpenCopyApiKey(state);
						if (!state) setApiKey(undefined);
					},
				}}
			/>
			<RegenerateApiKeyModal
				id={rowTarget.getTargetId}
				services={api.integrations}
				state={{
					open: rowTarget.getTriggers().regenerateApiKey,
					setOpen: (state: boolean) => {
						rowTarget.setTrigger("regenerateApiKey", state);
					},
				}}
				callbacks={{
					onSuccess: (key) => {
						setApiKey(key);
						setOpenCopyApiKey(true);
					},
				}}
			/>
		</div>
	);
};
