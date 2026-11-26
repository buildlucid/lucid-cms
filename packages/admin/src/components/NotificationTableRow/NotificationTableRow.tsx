import { useNavigate } from "@solidjs/router";
import type { Notification } from "@types";
import classnames from "classnames";
import { type Component, createMemo, Show } from "solid-js";
import NotificationIcon from "@/components/NotificationIcon/NotificationIcon";
import Pill from "@/components/Pill/Pill";
import Table from "@/components/Table/Table";
import type { Params as UpdateNotificationsParams } from "@/services/api/notifications/useUpdateMultiple";
import T from "@/translations";
import {
	getNotificationState,
	isExternalNotificationHref,
	isNotificationUnread,
	notificationStates,
} from "@/utils/notifications";

export interface NotificationTableRowProps {
	index: number;
	notification: Notification;
	onUpdate: (
		_params: Pick<UpdateNotificationsParams, "ids" | "read" | "archived">,
	) => void;
	onArchive: (_id: number) => void;
}

const NotificationTableRow: Component<NotificationTableRowProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const navigate = useNavigate();

	// ----------------------------------------
	// Memos
	const unread = createMemo(() => isNotificationUnread(props.notification));
	const archived = createMemo(() => props.notification.archivedAt !== null);
	//* unread shows as a bolder title with a dot after it, so only the states that say more get a pill
	const state = createMemo(() => {
		const key = getNotificationState(props.notification);
		return key === "attention" || key === "resolved"
			? notificationStates[key]
			: undefined;
	});
	//* Open external links explicitly; row navigation handles admin routes.
	const adminHref = createMemo(() =>
		props.notification.href &&
		!isExternalNotificationHref(props.notification.href)
			? props.notification.href
			: undefined,
	);

	// ----------------------------------------
	// Functions
	const markRead = () => {
		if (unread()) props.onUpdate({ ids: [props.notification.id], read: true });
	};
	const openNotification = () => {
		markRead();
		const href = props.notification.href;
		if (!href) return;

		if (isExternalNotificationHref(href)) {
			window.open(href, "_blank", "noopener,noreferrer");
		} else {
			navigate(href);
		}
	};

	// ----------------------------------------
	// Render
	return (
		<Table.Row
			index={props.index}
			href={adminHref()}
			onOpen={markRead}
			onClick={adminHref() ? undefined : openNotification}
			actions={[
				{
					label: T()("common.open"),
					type: "button",
					icon: "eye",
					show: props.notification.href !== null,
					onClick: openNotification,
					sortOrder: 0,
				},
				{
					label: unread()
						? T()("notifications.mark.read")
						: T()("notifications.mark.unread"),
					type: "button",
					icon: unread() ? "check" : "email",
					onClick: () =>
						props.onUpdate({ ids: [props.notification.id], read: unread() }),
					excludeFromRowClick: true,
					sortOrder: 10,
				},
				{
					label: archived()
						? T()("notifications.unarchive")
						: T()("notifications.archive"),
					type: "button",
					icon: archived() ? "restore" : "archive",
					onClick: () =>
						archived()
							? props.onUpdate({
									ids: [props.notification.id],
									archived: false,
								})
							: props.onArchive(props.notification.id),
					excludeFromRowClick: true,
					sortOrder: 20,
				},
			]}
		>
			<Table.Cell column="title" minWidth={320}>
				<div class="min-w-0 max-w-2xl">
					<div class="flex items-center gap-2">
						<p
							class={classnames(
								"truncate text-sm",
								unread() ? "font-medium text-title" : "text-subtitle",
							)}
							title={props.notification.title}
						>
							{props.notification.title}
						</p>
						<Show when={unread()}>
							<span
								class="size-1.5 shrink-0 rounded-full bg-primary"
								role="img"
								aria-label={T()("notifications.unread")}
							/>
						</Show>
						<Show when={state()}>
							{(current) => (
								<Pill size="xs" variant={current().pill} class="shrink-0">
									{current().label()}
								</Pill>
							)}
						</Show>
					</div>
					<Show when={props.notification.body}>
						{(body) => (
							<p class="truncate text-xs text-muted" title={body()}>
								{body()}
							</p>
						)}
					</Show>
				</div>
			</Table.Cell>
			<Table.Cell column="category" minWidth={160}>
				<span class="flex min-w-0 items-center gap-2">
					<NotificationIcon
						notification={props.notification}
						class="text-muted"
					/>
					<span class="truncate">{props.notification.category.label}</span>
				</span>
			</Table.Cell>
			<Table.Date
				column="updatedAt"
				date={props.notification.updatedAt}
				includeTime
			/>
		</Table.Row>
	);
};

export default NotificationTableRow;
