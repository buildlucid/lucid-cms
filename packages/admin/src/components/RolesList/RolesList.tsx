import {
	TbOutlineCalendar,
	TbOutlineLetterT,
	TbOutlineLock,
} from "solid-icons/tb";
import { type Component, For } from "solid-js";
import Button from "@/components/Button/Button";
import DeleteRoleModal from "@/components/DeleteRoleModal/DeleteRoleModal";
import EmptyState from "@/components/EmptyState/EmptyState";
import Pagination from "@/components/Pagination/Pagination";
import QueryBoundary from "@/components/QueryBoundary/QueryBoundary";
import RoleTableRow from "@/components/RoleTableRow/RoleTableRow";
import Table from "@/components/Table/Table";
import UpsertRoleDrawer from "@/components/UpsertRoleDrawer/UpsertRoleDrawer";
import ViewRoleDrawer from "@/components/ViewRoleDrawer/ViewRoleDrawer";
import type { QueryStateResponse } from "@/hooks/useQueryState/useQueryState";
import useRowTarget from "@/hooks/useRowTarget/useRowTarget";
import api from "@/services/api";
import T from "@/translations";

export const RolesList: Component<{
	state: {
		searchParams: QueryStateResponse;
		setOpenCreateRolePanel: (state: boolean) => void;
	};
}> = (props) => {
	// ----------------------------------
	// Hooks
	const rowTarget = useRowTarget({
		triggers: {
			view: false,
			update: false,
			delete: false,
		},
	});

	// ----------------------------------
	// Queries
	const roles = api.roles.useGetMultiple({
		queryParams: {
			queryString: props.state.searchParams.queryString,
			include: {
				permissions: true,
			},
		},
		enabled: () => props.state.searchParams.ready(),
	});

	// ----------------------------------------
	// Render
	return (
		<>
			<QueryBoundary
				error={roles.isLoadingError}
				empty={roles.data?.data.length === 0}
				queryState={props.state.searchParams}
				emptyFallback={
					<EmptyState
						title={T()("empty.states.roles.title")}
						description={T()("empty.states.roles.description")}
						actions={
							<Button
								size="sm"
								onClick={() => props.state.setOpenCreateRolePanel(true)}
							>
								{T()("permissions.roles.create")}
							</Button>
						}
					/>
				}
				class="flex-1 h-full"
			>
				<Table.Root
					id="roles.list"
					rowCount={roles.data?.data.length || 0}
					queryState={props.state.searchParams}
					columns={[
						{
							label: T()("common.name"),
							key: "name",
							icon: <TbOutlineLetterT />,
							sortable: true,
						},
						{
							label: T()("common.status"),
							key: "locked",
							icon: <TbOutlineLock />,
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
					loading={roles.isLoading}
					stale={roles.isPlaceholderData}
				>
					<For keyed={false} each={roles.data?.data || []}>
						{(role, i) => (
							<RoleTableRow index={i} role={role()} rowTarget={rowTarget} />
						)}
					</For>
				</Table.Root>
				<UpsertRoleDrawer
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().update,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("update", state);
						},
					}}
				/>
				<ViewRoleDrawer
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().view,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("view", state);
						},
					}}
				/>
				<DeleteRoleModal
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().delete,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("delete", state);
						},
					}}
				/>
			</QueryBoundary>
			<Pagination
				queryState={props.state.searchParams}
				pagination={roles.data?.pagination}
				loading={roles.isLoading}
				padding="md"
			/>
		</>
	);
};
