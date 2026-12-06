import { useIsFetching } from "@tanstack/solid-query";
import type { Role, NotificationTypeSettings as TypeSettings } from "@types";
import classnames from "classnames";
import { TbOutlineChevronDown } from "solid-icons/tb";
import { type Component, createMemo, createSignal, Show } from "solid-js";
import Checkbox from "@/components/Checkbox/Checkbox";
import SelectMultiple from "@/components/SelectMultiple/SelectMultiple";
import { Permissions, RoleReadRequirement } from "@/constants/permissions";
import api from "@/services/api";
import type { Params as UpdateTypeSettingsParams } from "@/services/api/notifications/useUpdateTypeSettings";
import { queryKeys } from "@/services/query-keys";
import userStore from "@/store/userStore/userStore";
import T from "@/translations";

export interface NotificationTypeSettingsProps {
	type: TypeSettings;
	roles: Role[];
}

const NotificationTypeSettings: Component<NotificationTypeSettingsProps> = (
	props,
) => {
	// ----------------------------------------
	// State & Hooks
	const [rolesOpen, setRolesOpen] = createSignal(false);

	// ----------------------------------------
	// Queries & Mutations
	const update = api.notifications.useUpdateTypeSettings();
	const typesFetching = useIsFetching(() => ({
		queryKey: queryKeys.notifications.types(),
	}));

	// ----------------------------------------
	// Memos
	const canUpdate = createMemo(
		() => userStore.get.hasPermission([Permissions.SettingsUpdate]).all,
	);
	const saving = createMemo(
		() => update.action.isPending || typesFetching() > 0,
	);
	const audience = createMemo(() =>
		props.type.audience.kind === "permission" ? props.type.audience : undefined,
	);
	//* picking roles needs the role list, which not everyone with settings access can read
	const shownAudience = createMemo(() =>
		userStore.get.meetsRequirement(RoleReadRequirement)
			? audience()
			: undefined,
	);
	const roleOptions = createMemo(() =>
		props.roles.map((role) => ({ value: role.id, label: role.name })),
	);
	const selectedRoles = createMemo(() => {
		const roleIds = audience()?.roleIds ?? [];
		return roleOptions().filter((option) => roleIds.includes(option.value));
	});
	const rolesSummary = createMemo(() =>
		selectedRoles().length > 0
			? selectedRoles()
					.map((role) => role.label)
					.join(", ")
			: T()("notifications.settings.roles.placeholder"),
	);

	// ----------------------------------------
	// Functions
	const save = (changes: Partial<Omit<UpdateTypeSettingsParams, "type">>) => {
		update.action.mutate({
			type: props.type.type,
			enabled: props.type.enabled,
			email: props.type.email,
			roleIds: audience()?.roleIds ?? null,
			...changes,
		});
	};

	// ----------------------------------------
	// Render
	return (
		//* spaced like `InfoRow.Item`, with the roles picker tucked closer beneath
		<li data-notification-type-settings class="px-5 py-4">
			<div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
				<div class="min-w-0 grow">
					<h3 class="text-sm font-medium">{props.type.label}</h3>
					<Show when={props.type.description}>
						<p class="mt-0.5 max-w-2xl text-sm">{props.type.description}</p>
					</Show>
				</div>
				<div class="flex shrink-0 items-center gap-2">
					<Checkbox
						id={`${props.type.type}-enabled`}
						value={props.type.enabled}
						onChange={(enabled) => save({ enabled })}
						label={T()("notifications.settings.in.app")}
						variant="button"
						disabled={props.type.mandatory || !canUpdate() || saving()}
						tooltip={
							props.type.mandatory
								? T()("notifications.settings.mandatory")
								: undefined
						}
					/>
					<Checkbox
						id={`${props.type.type}-email`}
						value={props.type.email}
						onChange={(email) => save({ email })}
						label={T()("notifications.settings.email")}
						variant="button"
						disabled={!props.type.enabled || !canUpdate() || saving()}
					/>
				</div>
			</div>
			<Show when={shownAudience()}>
				{(audience) => (
					<>
						<button
							type="button"
							class="mt-2 flex max-w-full items-center gap-1.5 text-xs text-muted transition-colors hover:text-body focus-ring rounded-md"
							aria-expanded={rolesOpen() ? "true" : "false"}
							onClick={() => setRolesOpen((open) => !open)}
						>
							<span class="shrink-0">
								{T()("notifications.settings.roles.label")}:
							</span>
							<span class="min-w-0 truncate text-subtitle">
								{rolesSummary()}
							</span>
							<TbOutlineChevronDown
								size={9}
								class={classnames("shrink-0 transition-transform", {
									"rotate-180": rolesOpen(),
								})}
							/>
						</button>
						<Show when={rolesOpen()}>
							<SelectMultiple
								id={`${props.type.type}-roles`}
								name="roleIds"
								description={T()("notifications.settings.roles.description", {
									permission: audience().permission,
								})}
								placeholder={T()("notifications.settings.roles.placeholder")}
								values={selectedRoles()}
								options={roleOptions()}
								disabled={!props.type.enabled || !canUpdate() || saving()}
								onChange={(values) =>
									save({
										roleIds:
											values.length === 0
												? null
												: values.map((value) => Number(value.value)),
									})
								}
								class="mt-3"
							/>
						</Show>
					</>
				)}
			</Show>
		</li>
	);
};

export default NotificationTypeSettings;
