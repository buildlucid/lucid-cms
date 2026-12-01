import {
	TbOutlineAt,
	TbOutlineBolt,
	TbOutlineCalendar,
	TbOutlineCircleCheck,
	TbOutlineLetterT,
	TbOutlineSend,
	TbOutlineStack2,
	TbOutlineTag,
} from "solid-icons/tb";
import { type Component, For } from "solid-js";
import DeleteEmailModal from "@/components/DeleteEmailModal/DeleteEmailModal";
import EmailTableRow from "@/components/EmailTableRow/EmailTableRow";
import EmptyState from "@/components/EmptyState/EmptyState";
import Pagination from "@/components/Pagination/Pagination";
import PreviewEmailDrawer from "@/components/PreviewEmailDrawer/PreviewEmailDrawer";
import QueryBoundary from "@/components/QueryBoundary/QueryBoundary";
import ResendEmailModal from "@/components/ResendEmailModal/ResendEmailModal";
import Table from "@/components/Table/Table";
import ViewEmailTransactionsDrawer from "@/components/ViewEmailTransactionsDrawer/ViewEmailTransactionsDrawer";
import type { QueryStateResponse } from "@/hooks/useQueryState/useQueryState";
import useRowTarget from "@/hooks/useRowTarget/useRowTarget";
import api from "@/services/api";
import T from "@/translations";

export const EmailsList: Component<{
	state: {
		searchParams: QueryStateResponse;
	};
}> = (props) => {
	// ----------------------------------
	// Hooks
	const rowTarget = useRowTarget({
		triggers: {
			preview: false,
			delete: false,
			resend: false,
			transactions: false,
		},
	});

	// ----------------------------------
	// Queries
	const emails = api.email.useGetMultiple({
		queryParams: {
			queryString: props.state.searchParams.queryString,
		},
		enabled: () => props.state.searchParams.ready(),
	});

	// ----------------------------------------
	// Render
	return (
		<>
			<QueryBoundary
				error={emails.isLoadingError}
				empty={emails.data?.data.length === 0}
				queryState={props.state.searchParams}
				emptyFallback={
					<EmptyState
						title={T()("empty.states.emails.title")}
						description={T()("empty.states.emails.description")}
					/>
				}
				class="flex-1 h-full"
			>
				<Table.Root
					id="emails.list.v2"
					rowCount={emails.data?.data.length || 0}
					queryState={props.state.searchParams}
					columns={[
						{
							label: T()("common.status"),
							key: "currentStatus",
							icon: <TbOutlineCircleCheck />,
							minWidth: 140,
						},
						{
							label: T()("common.subject"),
							key: "subject",
							icon: <TbOutlineLetterT />,
							minWidth: 320,
						},
						{
							label: T()("common.to"),
							key: "to",
							icon: <TbOutlineAt />,
							minWidth: 240,
						},
						{
							label: T()("email.templates.singular"),
							key: "template",
							icon: <TbOutlineStack2 />,
							minWidth: 180,
						},
						{
							label: T()("common.type"),
							key: "type",
							icon: <TbOutlineTag />,
							minWidth: 120,
						},
						{
							label: T()("common.priority"),
							key: "priority",
							icon: <TbOutlineBolt />,
							minWidth: 120,
						},
						{
							label: T()("common.attempt.count"),
							key: "attemptCount",
							icon: <TbOutlineSend />,
							sortable: true,
							minWidth: 140,
						},
						{
							label: T()("common.last.attempt"),
							key: "lastAttemptedAt",
							icon: <TbOutlineCalendar />,
							sortable: true,
							minWidth: 170,
						},
					]}
					loading={emails.isLoading}
					stale={emails.isPlaceholderData}
				>
					<For keyed={false} each={emails.data?.data || []}>
						{(email, i) => (
							<EmailTableRow index={i} email={email()} rowTarget={rowTarget} />
						)}
					</For>
				</Table.Root>
				<PreviewEmailDrawer
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().preview,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("preview", state);
						},
					}}
				/>
				<ViewEmailTransactionsDrawer
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().transactions,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("transactions", state);
						},
					}}
				/>
				<DeleteEmailModal
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().delete,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("delete", state);
						},
					}}
				/>
				<ResendEmailModal
					id={rowTarget.getTargetId}
					state={{
						open: rowTarget.getTriggers().resend,
						setOpen: (state: boolean) => {
							rowTarget.setTrigger("resend", state);
						},
					}}
				/>
			</QueryBoundary>
			<Pagination
				queryState={props.state.searchParams}
				pagination={emails.data?.pagination}
				loading={emails.isLoading}
				padding="md"
			/>
		</>
	);
};
