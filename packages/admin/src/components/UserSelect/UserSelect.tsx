import type { ErrorResult, FieldError } from "@types";
import classNames from "classnames";
import { TbOutlinePencil, TbOutlineX } from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createMemo,
	For,
	Match,
	Show,
	Switch,
} from "solid-js";
import Button from "@/components/Button/Button";
import DragDrop, {
	type DragDropControls,
} from "@/components/DragDrop/DragDrop";
import { FieldFeedback } from "@/components/FieldFeedback/FieldFeedback";
import { FormLabel } from "@/components/FormLabel/FormLabel";
import RelationCount from "@/components/RelationCount/RelationCount";
import UserDisplay from "@/components/UserDisplay/UserDisplay";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import pageBuilderModalsStore from "@/store/pageBuilderModalsStore/pageBuilderModalsStore";
import T from "@/translations";
import { moveArrayItem } from "@/utils/array-helpers";
import { normalizeFieldErrors } from "@/utils/error-helpers";
import helpers from "@/utils/helpers";
import type { UserRelationRef } from "@/utils/relation-field-helpers";

interface UserSelectProps {
	id: string;
	value: number[] | undefined;
	refs: Accessor<UserRelationRef[] | undefined>;
	onChange: (_value: number[], _refs: UserRelationRef[]) => void;
	multiple?: boolean;
	minItems?: number;
	maxItems?: number;
	copy?: {
		label?: string;
		describedBy?: string;
	};
	disabled?: boolean;
	required?: boolean;
	errors?: ErrorResult | FieldError | FieldError[];
	localized?: boolean;
	altLocaleError?: boolean;
	fieldColumnIsMissing?: boolean;
}

const USER_SELECT_DRAG_DROP_KEY = "user-select-zone";

export const UserSelect: Component<UserSelectProps> = (props) => {
	// -------------------------------
	// Functions
	const canOpenSelectModal = () =>
		props.disabled !== true &&
		(props.multiple !== true ||
			typeof props.maxItems !== "number" ||
			(props.refs()?.length ?? 0) < props.maxItems);

	const openUserSelectModal = () => {
		if (!canOpenSelectModal()) return;

		pageBuilderModalsStore.open("userSelect", {
			data: {
				multiple: isMultiple(),
				selected: props.value,
				selectedRefs: selectedUsers(),
			},
			onCallback: (selection) => {
				props.onChange(selection.value, selection.refs);
			},
		});
	};
	const clearSelection = () => {
		props.onChange([], []);
	};
	const removeSelectedUser = (userId: number) => {
		props.onChange(
			(props.value || []).filter((selectedId) => selectedId !== userId),
			selectedUsers().filter((user) => user.id !== userId),
		);
	};
	const reorderSelectedUsers = (ref: string, targetRef: string) => {
		if (props.disabled) return;

		const users = selectedUsers();
		const fromIndex = users.findIndex((user) => `${user.id}` === ref);
		const toIndex = users.findIndex((user) => `${user.id}` === targetRef);
		const nextUsers = moveArrayItem(users, fromIndex, toIndex);

		if (nextUsers === users) return;

		props.onChange(
			nextUsers.map((user) => user.id),
			nextUsers,
		);
	};

	// -------------------------------
	// Memos
	const isMultiple = createMemo(() => props.multiple === true);
	const selectedUserIds = createMemo(() => props.value ?? []);
	const selectedUsers = createMemo(() => props.refs() ?? []);
	const selectedUsersById = createMemo(() => {
		return new Map(selectedUsers().map((user) => [user.id, user]));
	});
	const selectedUser = createMemo(() => selectedUsers()[0]);
	const hasMaxItems = createMemo(() => typeof props.maxItems === "number");
	const hasReachedMaxItems = createMemo(
		() => hasMaxItems() && selectedUsers().length >= (props.maxItems || 0),
	);
	const canAddMore = createMemo(() => !hasReachedMaxItems());
	const fieldErrors = createMemo(() => normalizeFieldErrors(props.errors));
	const getItemErrors = (itemIndex: number) =>
		fieldErrors().filter((error) => error.itemIndex === itemIndex);
	const hasItemError = (itemIndex: number) =>
		getItemErrors(itemIndex).length > 0;
	const userName = createMemo(() => {
		const user = selectedUser();
		if (!user) return "";
		return helpers.formatUserName(user, "username-and-name");
	});

	// -------------------------------
	// Render
	return (
		<div class={"w-full"}>
			<FormLabel
				id={props.id}
				label={props.copy?.label}
				description={props.copy?.describedBy}
				required={props.required}
				theme={"basic"}
				altLocaleError={props.altLocaleError}
				localized={props.localized}
				fieldColumnIsMissing={props.fieldColumnIsMissing}
			/>
			<div id={props.id} class="w-full">
				<Switch>
					<Match when={isMultiple()}>
						<div class="w-full">
							<Show when={selectedUsers().length > 0}>
								<DragDrop
									animationMode="web-animation"
									sortOrder={(ref, targetRef) => {
										reorderSelectedUsers(ref, targetRef);
									}}
								>
									{({ dragDrop }) => (
										<div class="flex flex-col gap-2">
											<For each={selectedUserIds()}>
												{(userId, index) => (
													<Show when={selectedUsersById().get(userId)}>
														{(user) => (
															<UserSortableItem
																user={user()}
																hasError={hasItemError(index())}
																removeSelectedUser={removeSelectedUser}
																disabled={props.disabled}
																dragDrop={dragDrop}
															/>
														)}
													</Show>
												)}
											</For>
										</div>
									)}
								</DragDrop>
							</Show>
							<div
								class={classNames(
									"flex flex-wrap items-center justify-between gap-3",
									{
										"mt-3": selectedUsers().length > 0,
									},
								)}
							>
								<Button
									type="button"
									variant="outline"
									size="sm"
									data-field-action=""
									onClick={openUserSelectModal}
									disabled={props.disabled || !canAddMore()}
									class="capitalize"
								>
									{T()("users.select.action")}
								</Button>
								<Show when={selectedUsers().length > 0}>
									<p class="text-sm text-muted">
										<RelationCount
											count={selectedUserIds().length}
											min={props.minItems}
											max={props.maxItems}
											showLimit={true}
											class="tabular-nums"
										/>
									</p>
								</Show>
							</div>
						</div>
					</Match>
					<Match when={!isMultiple() && selectedUser()}>
						<div class="group w-full border border-border rounded-md bg-input px-3 py-2">
							<div class="flex items-center justify-between gap-3">
								<div class="flex min-w-0 flex-1 items-center gap-2.5">
									<Show when={selectedUser()}>
										{(user) => (
											<UserDisplay user={user()} variant="icon" size="md" />
										)}
									</Show>
									<div class="min-w-0">
										<span class="text-sm font-medium text-subtitle truncate block">
											{userName() || "-"}
										</span>
										<Show when={selectedUser()?.email}>
											{(email) => (
												<p class="text-xs text-muted truncate">{email()}</p>
											)}
										</Show>
									</div>
								</div>
								<div class="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
									<Button
										type="button"
										variant="ghost"
										size="xs"
										shape="square"
										data-field-action=""
										onClick={openUserSelectModal}
										disabled={props.disabled}
										tooltip={T()("common.edit")}
									>
										<TbOutlinePencil size={12} />
										<span class="sr-only">{T()("common.edit")}</span>
									</Button>
									<Button
										type="button"
										variant="danger-ghost"
										size="xs"
										shape="square"
										onClick={clearSelection}
										disabled={props.disabled}
										tooltip={T()("common.clear")}
									>
										<TbOutlineX size={14} />
										<span class="sr-only">{T()("common.clear")}</span>
									</Button>
								</div>
							</div>
						</div>
					</Match>
					<Match when={selectedUserIds().length === 0}>
						<Button
							type="button"
							variant="outline"
							size="sm"
							data-field-action=""
							onClick={openUserSelectModal}
							disabled={props.disabled || !canAddMore()}
							class="capitalize"
						>
							{T()("users.select.action")}
						</Button>
					</Match>
				</Switch>
			</div>
			<FieldFeedback
				id={props.id}
				describedBy={props.copy?.describedBy}
				errors={props.errors}
			/>
		</div>
	);
};

const UserSortableItem: Component<{
	user: UserRelationRef;
	hasError: boolean;
	removeSelectedUser: (userId: number) => void;
	dragDrop: DragDropControls;
	disabled?: boolean;
}> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const brickStore = useBrickStore();

	// ----------------------------------------
	// Render
	return (
		<div
			data-dragkey={USER_SELECT_DRAG_DROP_KEY}
			data-dragref={`${props.user.id}`}
			style={{
				"view-transition-name": `user-select-item-${props.user.id}`,
			}}
			class={classNames(
				"group flex items-center justify-between gap-3 rounded-md border bg-input px-3 py-2 transition-colors transform-gpu",
				{
					"border-border": !props.hasError,
					"border-danger ring-1 ring-inset ring-danger": props.hasError,
					"opacity-60":
						props.dragDrop.getDragging()?.ref === `${props.user.id}`,
					"ring-1 ring-inset ring-primary":
						props.dragDrop.getDraggingTarget()?.ref === `${props.user.id}` &&
						props.dragDrop.getDragging()?.ref !== `${props.user.id}` &&
						!props.hasError,
					"cursor-grab active:cursor-grabbing": props.disabled !== true,
				},
			)}
			draggable={props.disabled !== true ? "true" : "false"}
			onDragStart={(e) => {
				brickStore.get.startRelationFieldDrag();
				props.dragDrop.onDragStart(e, {
					ref: `${props.user.id}`,
					key: USER_SELECT_DRAG_DROP_KEY,
				});
			}}
			onDragEnd={(e) => {
				props.dragDrop.onDragEnd(e);
				brickStore.get.endRelationFieldDrag();
			}}
			onDragEnter={(e) =>
				props.dragDrop.onDragEnter(e, {
					ref: `${props.user.id}`,
					key: USER_SELECT_DRAG_DROP_KEY,
				})
			}
			onDragOver={(e) => props.dragDrop.onDragOver(e)}
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<UserDisplay user={props.user} variant="icon" size="md" />
				<div class="min-w-0">
					<p class="truncate text-sm font-medium text-subtitle">
						{helpers.formatUserName(props.user, "username-and-name") || "-"}
					</p>
					<Show when={props.user.email}>
						{(email) => <p class="truncate text-xs text-muted">{email()}</p>}
					</Show>
				</div>
			</div>
			<div class="opacity-0 transition-opacity duration-200 group-hover:opacity-100">
				<Button
					type="button"
					variant="danger-ghost"
					size="xs"
					shape="square"
					onClick={() => props.removeSelectedUser(props.user.id)}
					disabled={props.disabled}
					aria-label={T()("common.remove")}
					tooltip={T()("common.remove")}
				>
					<TbOutlineX size={14} />
				</Button>
			</div>
		</div>
	);
};
