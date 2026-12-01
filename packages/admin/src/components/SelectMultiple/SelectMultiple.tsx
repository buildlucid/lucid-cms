import { debounce } from "@solid-primitives/scheduled";
import type { JSX } from "@solidjs/web";
import type { ErrorResult, FieldError } from "@types";
import classnames from "classnames";
import {
	TbOutlineArrowsSort,
	TbOutlineCheck,
	TbOutlineX,
} from "solid-icons/tb";
import {
	createEffect,
	createMemo,
	createSignal,
	For,
	Match,
	omit,
	Show,
	Switch,
} from "solid-js";
import Field from "@/components/Field/Field";
import Menu from "@/components/Menu/Menu";
import type { SelectSearch } from "@/components/Select/Select";
import Spinner from "@/components/Spinner/Spinner";
import T from "@/translations";

export type SelectMultipleOption = {
	value: string | number;
	label: string;
	/** Prevents adding or removing this option. */
	locked?: boolean;
};

export type SelectMultipleVariant = "default" | "list";

export interface SelectMultipleProps<
	Option extends SelectMultipleOption = SelectMultipleOption,
>
	extends JSX.AriaAttributes {
	id: string;
	name: string;
	values: Option[];
	onChange: (_values: Option[]) => void;
	options: Option[];
	label?: string;
	placeholder?: string;
	description?: string;
	errors?: ErrorResult | FieldError;
	required?: boolean;
	disabled?: boolean;
	/** Adds a search input above the options, for options found as people type. */
	search?: SelectSearch;
	/** Shows selected options as chips, or as a list of rows. @default "default" */
	variant?: SelectMultipleVariant;
	labelStart?: JSX.Element;
	labelEnd?: JSX.Element;
	/** Applied to the field. Target `[data-select-multiple-trigger]` for the trigger. */
	class?: string;
	renderValue?: (_props: {
		value: Option;
		removeValue: () => void;
	}) => JSX.Element;
	renderOption?: (_props: { option: Option; selected: boolean }) => JSX.Element;
}

/**
 * A dropdown for choosing several options, with a label, description and
 * validation errors.
 *
 * @example
 * ```tsx
 * import { SelectMultiple } from "@lucidcms/admin/components";
 * import { useTranslation } from "@lucidcms/admin/hooks";
 *
 * const { t } = useTranslation();
 *
 * return (
 * 	<SelectMultiple
 * 		id="tags"
 * 		name="tags"
 * 		label={t("tags")}
 * 		values={tags()}
 * 		onChange={setTags}
 * 		options={tagOptions()}
 * 	/>
 * );
 * ```
 */
function SelectMultiple<
	Option extends SelectMultipleOption = SelectMultipleOption,
>(props: SelectMultipleProps<Option>) {
	// ----------------------------------------
	// State & Hooks
	const ariaProps = omit(
		props,
		"id",
		"name",
		"values",
		"onChange",
		"options",
		"label",
		"placeholder",
		"description",
		"errors",
		"required",
		"disabled",
		"search",
		"variant",
		"labelStart",
		"labelEnd",
		"class",
		"renderValue",
		"renderOption",
	);
	const [open, setOpen] = createSignal(false);
	//* typed text, so re-rendering the input doesn't put back the value from before the debounce
	const searchValue = createMemo(() => props.search?.value ?? "");
	const [searchDraft, setSearchDraft] = createSignal(searchValue);
	const stacked = () => props.variant === "list";

	// ----------------------------------------
	// Functions
	const setSearchQuery = debounce(
		(value: string) => props.search?.onChange(value),
		300,
	);
	const setValues = (values: Option[]) => {
		if (props.disabled) {
			return;
		}

		props.onChange(values);
	};
	const isLocked = (value: Option) =>
		value.locked === true ||
		props.options.some(
			(option) => option.value === value.value && option.locked === true,
		);
	const removeValue = (value: Option) => {
		if (isLocked(value)) return;
		setValues(props.values.filter((v) => v.value !== value.value));
	};
	const toggleValue = (value: Option) => {
		const exists = props.values.find((v) => v.value === value.value);
		if (!exists) {
			setValues([...props.values, value]);
		} else {
			removeValue(value);
		}
	};

	// ----------------------------------------
	// Effects
	createEffect(
		() => props.disabled,
		(disabled) => {
			if (disabled) {
				setOpen(false);
			}
		},
	);

	// ----------------------------------------
	// Render
	return (
		<Field.Root
			id={props.id}
			required={props.required}
			disabled={props.disabled}
			errors={props.errors}
			class={props.class}
		>
			<Show when={props.label !== undefined || props.labelEnd !== undefined}>
				<Field.Label start={props.labelStart} end={props.labelEnd}>
					{props.label}
				</Field.Label>
			</Show>
			<Menu.Root
				open={open()}
				onOpenChange={(open) => setOpen(!props.disabled && open)}
				gutter={5}
			>
				<Menu.Trigger
					{...ariaProps}
					data-select-multiple-trigger
					id={props.id}
					class={classnames(
						"focus-field overflow-hidden text-sm text-subtitle w-full justify-between disabled:cursor-not-allowed disabled:opacity-50 bg-input border border-border flex min-h-9 rounded-md transition-colors",
						{
							"items-center px-2": !stacked(),
							"gap-2 p-2": stacked(),
							"items-start": stacked() && props.values.length > 0,
							"items-center": stacked() && props.values.length === 0,
						},
					)}
					disabled={props.disabled}
				>
					<div
						class={classnames("flex min-w-0 flex-1 flex-wrap text-left", {
							"gap-1": !stacked(),
							"gap-0": stacked(),
						})}
					>
						<For
							each={props.values}
							fallback={<span class="text-body">{props.placeholder}</span>}
						>
							{(value) => (
								<span
									data-select-multiple-value
									class={classnames(
										"group relative flex min-w-0 max-w-full items-center gap-1 text-sm transition-colors focus:outline-hidden",
										{
											"overflow-hidden rounded-md px-2 py-0.5 bg-secondary hover:bg-secondary-hover text-secondary-foreground":
												!stacked(),
											"w-full rounded-none first:rounded-t-md last:rounded-b-md border-x border-t last:border-b border-border bg-card hover:bg-card-hover text-subtitle px-2 py-1.5":
												stacked(),
										},
									)}
								>
									<Show
										when={props.renderValue}
										fallback={
											<>
												<span class="min-w-0 truncate">{value.label}</span>
												<Show when={!props.disabled && !isLocked(value)}>
													<span
														class={classnames(
															"flex items-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100",
															{
																"absolute inset-y-0 inset-e-0 ps-6 pe-1 bg-linear-to-l from-secondary-hover from-60% to-transparent":
																	!stacked(),
																"ml-auto": stacked(),
															},
														)}
													>
														<span
															role="button"
															tabindex={0}
															data-select-multiple-remove
															aria-label={`${T()("common.remove")} ${value.label}`}
															class="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-current hover:bg-danger hover:text-danger-foreground focus-ring"
															onPointerDown={(event) => event.stopPropagation()}
															onClick={(event) => {
																event.stopPropagation();
																event.preventDefault();
																removeValue(value);
															}}
															onKeyDown={(event) => {
																if (
																	event.key !== "Enter" &&
																	event.key !== " "
																) {
																	return;
																}
																event.stopPropagation();
																event.preventDefault();
																removeValue(value);
															}}
														>
															<TbOutlineX size={10} />
														</span>
													</span>
												</Show>
											</>
										}
									>
										{(renderValue) =>
											renderValue()({
												value,
												removeValue: () => removeValue(value),
											})
										}
									</Show>
								</span>
							)}
						</For>
					</div>
					<div class="ml-2 flex shrink-0 self-center items-center">
						<TbOutlineArrowsSort size={14} class="text-subtitle ml-1" />
					</div>
				</Menu.Trigger>
				<Menu.Content matchTriggerWidth class="max-h-36 overflow-y-auto z-70">
					<Show when={props.search}>
						{(search) => (
							// oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- keeps typing out of the menu's keyboard navigation
							<div
								class="sticky -top-1.5 z-10 -mx-1.5 -mt-1.5 bg-popover p-1.5"
								onKeyDown={(event) => event.stopPropagation()}
							>
								<div class="relative">
									<input
										type="text"
										class="bg-input px-2 rounded-md w-full border border-border text-sm text-subtitle font-medium h-9 focus-field"
										placeholder={search().placeholder || T()("common.search")}
										value={searchDraft()}
										onInput={(event) => {
											setSearchDraft(event.currentTarget.value);
											setSearchQuery(event.currentTarget.value);
										}}
									/>
									<Show when={search().loading}>
										<div class="absolute right-2 top-0 bottom-0 flex items-center">
											<Spinner size="sm" />
										</div>
									</Show>
								</div>
							</div>
						)}
					</Show>
					<Switch>
						<Match when={props.options.length > 0}>
							<For each={props.options}>
								{(option) => {
									const selected = () =>
										props.values.some((v) => v.value === option.value);

									return (
										<Menu.Item
											closeOnSelect={false}
											textValue={option.label}
											disabled={props.disabled || option.locked === true}
											selected={selected()}
											onSelect={() => toggleValue(option)}
											end={
												selected() ? (
													<TbOutlineCheck size={14} class="shrink-0" />
												) : undefined
											}
										>
											{props.renderOption
												? props.renderOption({
														option,
														selected: selected(),
													})
												: option.label}
										</Menu.Item>
									);
								}}
							</For>
						</Match>
						<Match when={props.options.length === 0 && props.search?.value}>
							<span class="text-body w-full block px-2 py-1 text-sm">
								{T()("empty.states.search.no.results")}
							</span>
						</Match>
						<Match when={props.options.length === 0}>
							<span class="text-body w-full block px-2 py-1 text-sm">
								{T()("empty.states.options")}
							</span>
						</Match>
					</Switch>
				</Menu.Content>
			</Menu.Root>
			<Field.Error />
			<Show when={props.description}>
				{(description) => (
					<Field.Description>{description()}</Field.Description>
				)}
			</Show>
		</Field.Root>
	);
}

export default SelectMultiple;
