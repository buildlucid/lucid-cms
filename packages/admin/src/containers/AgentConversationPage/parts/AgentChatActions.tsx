import type { JSX } from "@solidjs/web";
import { TbOutlineInfoCircle, TbOutlineRepeat } from "solid-icons/tb";
import { type Component, Show } from "solid-js";
import ActionMenu from "@/components/ActionMenu/ActionMenu";
import Button from "@/components/Button/Button";
import T from "@/translations";

const AgentChatActions: Component<{
	routineCard?: { open: boolean; onToggle: () => void };
	runRoutine?: { disabled: boolean; onRun: () => void };
	details: { open: boolean; onToggle: () => void };
	onRename: () => void;
	onDelete: () => void;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<>
			<Show when={props.routineCard}>
				{(card) => (
					<SidebarToggle
						label={T()("agent.routine.card.toggle")}
						open={card().open}
						onToggle={card().onToggle}
						icon={<TbOutlineRepeat size={12} />}
					/>
				)}
			</Show>
			<SidebarToggle
				label={T()("agent.chat.details.toggle")}
				open={props.details.open}
				onToggle={props.details.onToggle}
				icon={<TbOutlineInfoCircle size={12} />}
			/>
			<ActionMenu
				variant="ghost"
				actions={[
					{
						label: T()("agent.routine.run.now"),
						type: "button",
						icon: "rotate",
						show: props.runRoutine !== undefined,
						disabled: props.runRoutine?.disabled,
						onClick: () => props.runRoutine?.onRun(),
					},
					{
						label: T()("common.rename"),
						type: "button",
						icon: "pen",
						onClick: () => props.onRename(),
					},
					{
						label: T()("common.delete"),
						type: "button",
						icon: "trash",
						variant: "danger",
						onClick: () => props.onDelete(),
					},
				]}
			/>
		</>
	);
};

const SidebarToggle: Component<{
	label: string;
	open: boolean;
	onToggle: () => void;
	icon: JSX.Element;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div class="hidden lg:flex">
			<Button
				size="xs"
				shape="square"
				variant={props.open ? "outline" : "ghost"}
				aria-pressed={props.open ? "true" : "false"}
				aria-label={props.label}
				tooltip={props.label}
				onClick={() => props.onToggle()}
			>
				{props.icon}
			</Button>
		</div>
	);
};

export default AgentChatActions;
