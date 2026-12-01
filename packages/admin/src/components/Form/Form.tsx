import type { JSX } from "@solidjs/web";
import type { ErrorResponse } from "@types";
import classNames from "classnames";
import { TbOutlineAlertTriangle } from "solid-icons/tb";
import { type Component, createMemo, Match, Show, Switch } from "solid-js";
import Button from "@/components/Button/Button";
import ErrorMessage from "@/components/ErrorMessage/ErrorMessage";
import ErrorState from "@/components/ErrorState/ErrorState";
import T from "@/translations";

export const Form: Component<{
	queryState?: {
		isError?: boolean;
	};
	state: {
		isLoading: boolean;
		isDisabled?: boolean;
		errors: ErrorResponse | undefined;
	};
	content: {
		submit: string;
	};
	options?: {
		buttonFullWidth?: boolean;
		buttonSize?: "sm" | "md" | "lg";
		/** Space above the submit button. Auth forms use `lg` when nothing sits under their last input. @default "md" */
		submitSpacing?: "md" | "lg";
		disableErrorMessage?: boolean;
		errorPlacement?: "above" | "inline";
		hideSubmitWhenDisabled?: boolean;
	};
	onSubmit?: () => void;
	children: JSX.Element;
	submitRow?: JSX.Element;
}> = (props) => {
	// ----------------------------------------
	// Memos
	const showSubmitButton = createMemo(() => {
		if (props.options?.hideSubmitWhenDisabled !== true) return true;
		return !props.state.isDisabled;
	});
	const errorMessage = createMemo(() => {
		if (props.options?.disableErrorMessage === true) return undefined;
		return props.state.errors?.message;
	});
	const showInlineError = createMemo(() => {
		return props.options?.errorPlacement === "inline";
	});

	// ----------------------------------------
	// Render
	return (
		<Switch>
			<Match when={props.queryState?.isError}>
				<ErrorState
					icon={<TbOutlineAlertTriangle />}
					title={T()("errors.generic.title")}
					description={T()("errors.generic.message")}
				/>
			</Match>
			<Match when={!props.queryState?.isError}>
				<form
					class="w-full"
					onSubmit={(e) => {
						e.preventDefault();
						if (props.onSubmit) props.onSubmit();
					}}
				>
					<div class="flex w-full flex-col gap-3">{props.children}</div>
					<Show when={showSubmitButton() || props.submitRow || errorMessage()}>
						<div
							class={classNames("w-full", {
								"mt-4": props.options?.submitSpacing !== "lg",
								"mt-8": props.options?.submitSpacing === "lg",
							})}
						>
							<Show when={errorMessage() && !showInlineError()}>
								<ErrorMessage
									theme="basic"
									message={errorMessage()}
									classes="mb-4"
								/>
							</Show>

							<div class="flex items-center gap-2">
								<Show when={showSubmitButton()}>
									<Button
										size={props.options?.buttonSize || "md"}
										class={classNames({
											"w-full": props.options?.buttonFullWidth,
										})}
										type="submit"
										variant="primary"
										loading={props.state.isLoading}
										disabled={props.state.isDisabled}
									>
										{props.content.submit}
									</Button>
								</Show>
								<Show when={errorMessage() && showInlineError()}>
									<ErrorMessage
										theme="inline"
										message={errorMessage()}
										classes="min-w-0 flex-1"
									/>
								</Show>
								<Show when={props.submitRow}>{props.submitRow}</Show>
							</div>
						</div>
					</Show>
				</form>
			</Match>
		</Switch>
	);
};
