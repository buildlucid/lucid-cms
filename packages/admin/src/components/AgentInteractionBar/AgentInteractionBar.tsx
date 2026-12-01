import type { JSX } from "@solidjs/web";
import classnames from "classnames";
import {
	TbOutlineCode,
	TbOutlineMessage,
	TbOutlinePlayerStop,
	TbOutlineRotate,
} from "solid-icons/tb";
import { type Component, Show } from "solid-js";
import Button from "@/components/Button/Button";
import T from "@/translations";

const AgentInteractionBar: Component<{
	id?: string;
	title: JSX.Element;
	onRedirect?: () => void;
	redirecting?: boolean;
	onStop?: () => void;
	/** Shows a button that reveals the data the interaction acts on, such as a confirmation's input. */
	details?: { open: boolean; onToggle: () => void };
	class?: string;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div
			class={classnames(
				"flex items-start gap-3 border-b border-border bg-background px-4 py-3",
				props.class,
			)}
		>
			<span
				aria-hidden="true"
				class="mt-2.25 size-1.5 shrink-0 rounded-full bg-primary"
			/>
			<div id={props.id} class="min-w-0 grow text-sm leading-6 text-subtitle">
				{props.title}
			</div>
			<div class="-my-0.5 -me-1.5 flex shrink-0 items-center gap-1">
				<Show when={props.details}>
					{(details) => (
						<Button
							type="button"
							variant="ghost"
							size="xs"
							shape="circle"
							aria-pressed={details().open ? "true" : "false"}
							aria-label={T()(
								details().open
									? "agent.interaction.details.hide"
									: "agent.interaction.details.show",
							)}
							tooltip={T()(
								details().open
									? "agent.interaction.details.hide"
									: "agent.interaction.details.show",
							)}
							onClick={() => details().onToggle()}
						>
							<TbOutlineCode size={12} />
						</Button>
					)}
				</Show>
				<Show when={props.onRedirect}>
					<Button
						type="button"
						variant="ghost"
						size="xs"
						shape="circle"
						aria-label={T()(
							props.redirecting
								? "agent.interaction.return"
								: "agent.interaction.redirect",
						)}
						tooltip={T()(
							props.redirecting
								? "agent.interaction.return"
								: "agent.interaction.redirect",
						)}
						onClick={() => props.onRedirect?.()}
					>
						<Show
							when={props.redirecting}
							fallback={<TbOutlineMessage size={12} />}
						>
							<TbOutlineRotate size={12} />
						</Show>
					</Button>
				</Show>
				<Show when={props.onStop}>
					<Button
						type="button"
						variant="ghost"
						size="xs"
						shape="circle"
						aria-label={T()("agent.question.stop")}
						tooltip={T()("agent.question.stop")}
						onClick={() => props.onStop?.()}
					>
						<TbOutlinePlayerStop size={10} />
					</Button>
				</Show>
			</div>
		</div>
	);
};

export default AgentInteractionBar;
