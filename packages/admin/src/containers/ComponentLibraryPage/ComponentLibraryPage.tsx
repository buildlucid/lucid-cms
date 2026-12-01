import textLogo from "@assets/svgs/text-logo-light.svg?url";
import type { RichTextJSON } from "@lucidcms/richtext";
import type { JSX } from "@solidjs/web";
import {
	TbOutlineAlertTriangle,
	TbOutlineEye,
	TbOutlineKey,
	TbOutlineLinkOff,
	TbOutlineLock,
	TbOutlinePencil,
	TbOutlinePlus,
	TbOutlineTrash,
	TbOutlineX,
} from "solid-icons/tb";
import { type Component, createSignal, For, Repeat } from "solid-js";
import ActionMenu, {
	type ActionMenuItem,
	type ActionMenuSize,
} from "@/components/ActionMenu/ActionMenu";
import Alert, {
	type AlertAppearance,
	type AlertVariant,
} from "@/components/Alert/Alert";
import AspectRatio, {
	type AspectRatioValue,
} from "@/components/AspectRatio/AspectRatio";
import Button, {
	type ButtonShape,
	type ButtonSize,
	type ButtonVariant,
} from "@/components/Button/Button";
import CardState from "@/components/CardState/CardState";
import Checkbox, { type CheckboxVariant } from "@/components/Checkbox/Checkbox";
import CodeEditor from "@/components/CodeEditor/CodeEditor";
import ColorPicker from "@/components/ColorPicker/ColorPicker";
import Copy from "@/components/Copy/Copy";
import DateText from "@/components/DateText/DateText";
import DetailsList from "@/components/DetailsList/DetailsList";
import Drawer from "@/components/Drawer/Drawer";
import EmptyState from "@/components/EmptyState/EmptyState";
import ErrorState from "@/components/ErrorState/ErrorState";
import Field from "@/components/Field/Field";
import FilterPanel, {
	type FilterField,
} from "@/components/FilterPanel/FilterPanel";
import FilterToggle from "@/components/FilterToggle/FilterToggle";
import Grid, { type GridColumnCount } from "@/components/Grid/Grid";
import HaloIcon from "@/components/HaloIcon/HaloIcon";
import Image from "@/components/Image/Image";
import InfoRow from "@/components/InfoRow/InfoRow";
import Input, { type InputType } from "@/components/Input/Input";
import Kbd from "@/components/Kbd/Kbd";
import Link, {
	type LinkShape,
	type LinkSize,
	type LinkVariant,
} from "@/components/Link/Link";
import Menu from "@/components/Menu/Menu";
import Modal, { type ModalSize } from "@/components/Modal/Modal";
import PageLayout from "@/components/PageLayout/PageLayout";
import Pagination, {
	type PaginationVariant,
} from "@/components/Pagination/Pagination";
import PerPageSelect from "@/components/PerPageSelect/PerPageSelect";
import Pill, { type PillSize, type PillVariant } from "@/components/Pill/Pill";
import ProgressBar, {
	type ProgressBarSize,
	type ProgressBarVariant,
} from "@/components/ProgressBar/ProgressBar";
import QueryBoundary from "@/components/QueryBoundary/QueryBoundary";
import QuerySort from "@/components/QuerySort/QuerySort";
import QueryToolbar from "@/components/QueryToolbar/QueryToolbar";
import RichText from "@/components/RichText/RichText";
import SectionHeading from "@/components/SectionHeading/SectionHeading";
import Select, { type SelectSize } from "@/components/Select/Select";
import SelectMultiple, {
	type SelectMultipleOption,
	type SelectMultipleVariant,
} from "@/components/SelectMultiple/SelectMultiple";
import Skeleton from "@/components/Skeleton/Skeleton";
import Slider from "@/components/Slider/Slider";
import Spinner, { type SpinnerSize } from "@/components/Spinner/Spinner";
import StateNote from "@/components/StateNote/StateNote";
import StatusIndicator, {
	type StatusIndicatorSize,
	type StatusIndicatorVariant,
} from "@/components/StatusIndicator/StatusIndicator";
import Switch from "@/components/Switch/Switch";
import Table from "@/components/Table/Table";
import Tabs from "@/components/Tabs/Tabs";
import Textarea from "@/components/Textarea/Textarea";
import Tooltip, { type TooltipPlacement } from "@/components/Tooltip/Tooltip";
import UserDisplay, {
	type UserDisplaySize,
	type UserDisplayVariant,
} from "@/components/UserDisplay/UserDisplay";
import { usePageTitle } from "@/hooks/usePageTitle/usePageTitle";
import useQueryState, {
	pagination,
	sort,
	textFilter,
} from "@/hooks/useQueryState/useQueryState";
import { useTableSelection } from "@/hooks/useTableSelection/useTableSelection";

/**
 * Keys of a record over each exported union, so adding or removing a value
 * breaks this page until it is shown here.
 */
const valuesOf = <T extends string>(record: Record<T, true>) =>
	Object.keys(record) as T[];

const BUTTON_VARIANTS = valuesOf<ButtonVariant>({
	primary: true,
	secondary: true,
	outline: true,
	danger: true,
	"danger-outline": true,
	ghost: true,
	"danger-ghost": true,
	toolbar: true,
});
const BUTTON_SIZES = valuesOf<ButtonSize>({
	xs: true,
	sm: true,
	md: true,
	lg: true,
});
const BUTTON_SHAPES = valuesOf<ButtonShape>({
	standard: true,
	square: true,
	circle: true,
});
const LINK_VARIANTS = valuesOf<LinkVariant>({
	primary: true,
	secondary: true,
	outline: true,
	danger: true,
	"danger-outline": true,
	ghost: true,
});
const LINK_SIZES = valuesOf<LinkSize>({
	xs: true,
	sm: true,
	md: true,
	lg: true,
});
const LINK_SHAPES = valuesOf<LinkShape>({
	standard: true,
	square: true,
	circle: true,
});
const TOOLTIP_PLACEMENTS = valuesOf<TooltipPlacement>({
	top: true,
	bottom: true,
	left: true,
	right: true,
});
const CHECKBOX_VARIANTS = valuesOf<CheckboxVariant>({
	default: true,
	button: true,
	"button-primary": true,
	"button-secondary": true,
	"button-danger": true,
});
const SELECT_SIZES = valuesOf<SelectSize>({ sm: true, md: true });
const SELECT_MULTIPLE_VARIANTS = valuesOf<SelectMultipleVariant>({
	default: true,
	list: true,
});
const ALERT_VARIANTS = valuesOf<AlertVariant>({
	info: true,
	success: true,
	warning: true,
	danger: true,
});
const ALERT_APPEARANCES = valuesOf<AlertAppearance>({
	block: true,
	bar: true,
	floating: true,
});
const PILL_VARIANTS = valuesOf<PillVariant>({
	primary: true,
	"primary-subtle": true,
	secondary: true,
	success: true,
	"success-subtle": true,
	danger: true,
	"danger-subtle": true,
	warning: true,
	"warning-subtle": true,
	info: true,
	"info-subtle": true,
	neutral: true,
	outline: true,
	yellow: true,
	"yellow-subtle": true,
	green: true,
	"green-subtle": true,
	blue: true,
	"blue-subtle": true,
	purple: true,
	"purple-subtle": true,
});
const PILL_SIZES = valuesOf<PillSize>({ xs: true, sm: true });
const PROGRESS_BAR_VARIANTS = valuesOf<ProgressBarVariant>({
	primary: true,
	"primary-subtle": true,
	secondary: true,
	success: true,
	"success-subtle": true,
	danger: true,
	"danger-subtle": true,
	warning: true,
	"warning-subtle": true,
	neutral: true,
});
const PROGRESS_BAR_SIZES = valuesOf<ProgressBarSize>({
	sm: true,
	md: true,
	lg: true,
});
const SPINNER_SIZES = valuesOf<SpinnerSize>({
	xs: true,
	sm: true,
	md: true,
	lg: true,
});
const STATUS_INDICATOR_VARIANTS = valuesOf<StatusIndicatorVariant>({
	primary: true,
	"primary-subtle": true,
	success: true,
	"success-subtle": true,
	danger: true,
	"danger-subtle": true,
	warning: true,
	"warning-subtle": true,
	info: true,
	"info-subtle": true,
	neutral: true,
	"neutral-subtle": true,
	yellow: true,
	"yellow-subtle": true,
	green: true,
	"green-subtle": true,
	blue: true,
	"blue-subtle": true,
	purple: true,
	"purple-subtle": true,
});
const STATUS_INDICATOR_SIZES = valuesOf<StatusIndicatorSize>({
	xs: true,
	sm: true,
	md: true,
});
const ACTION_MENU_SIZES = valuesOf<ActionMenuSize>({
	xs: true,
	sm: true,
	md: true,
});
const ASPECT_RATIOS = valuesOf<AspectRatioValue>({
	"1:1": true,
	"4:3": true,
	"16:9": true,
	"21:9": true,
});
const GRID_COLUMNS: GridColumnCount[] = [2, 3, 4];
const PAGINATION_VARIANTS = valuesOf<PaginationVariant>({
	footer: true,
	inline: true,
});
const USER_DISPLAY_VARIANTS = valuesOf<UserDisplayVariant>({
	icon: true,
	horizontal: true,
	stacked: true,
});
const USER_DISPLAY_SIZES = valuesOf<UserDisplaySize>({
	xs: true,
	sm: true,
	md: true,
	lg: true,
});
const INPUT_TYPES = valuesOf<InputType>({
	text: true,
	email: true,
	password: true,
	number: true,
	url: true,
	tel: true,
	search: true,
	date: true,
	"datetime-local": true,
	time: true,
	color: true,
});

const demoActions: ActionMenuItem[] = [
	{ type: "button", label: "Preview", icon: "eye", sortOrder: 0 },
	{ type: "button", label: "Edit", icon: "pen", sortOrder: 10 },
	{ type: "button", label: "Duplicate", icon: "copy", sortOrder: 30 },
	{
		type: "button",
		label: "Publish",
		icon: "check",
		variant: "primary",
		sortOrder: 50,
	},
	{
		type: "button",
		label: "Delete",
		icon: "trash",
		variant: "danger",
		sortOrder: 70,
	},
];

const demoUser = {
	username: "ada",
	firstName: "Ada",
	lastName: "Lovelace",
};

const demoRows = [
	{ id: 1, name: "Homepage", status: "Published", createdAt: "2025-02-11" },
	{ id: 2, name: "About us", status: "Draft", createdAt: "2025-04-02" },
	{ id: 3, name: "Contact", status: "Published", createdAt: "2025-06-23" },
];

const demoFilterFields: FilterField[] = [
	{ key: "title", label: "Title", type: "text" },
	{ key: "status", label: "Status", type: "text" },
];

const demoSorts = [
	{ key: "name", label: "Name" },
	{ key: "createdAt", label: "Created at" },
];

const selectOptions = [
	{ value: "option1", label: "Option one" },
	{ value: "option2", label: "Option two" },
	{ value: "option3", label: "Option three" },
];
const multipleOptions: SelectMultipleOption[] = [
	{ value: "editor", label: "Editor" },
	{ value: "author", label: "Author" },
	{ value: "admin", label: "Admin" },
];

/** A stacked row of examples with the value each one is showing. */
const Row: Component<{ label: string; children: JSX.Element }> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div class="flex flex-wrap items-center gap-2">
			<code class="w-44 shrink-0 text-xs text-muted">{props.label}</code>
			{props.children}
		</div>
	);
};

const ComponentLibraryPage: Component = () => {
	// ----------------------------------------
	// State
	usePageTitle(() => "Component Library");
	const tableSelection = useTableSelection<(typeof demoRows)[number]>();
	const [inputValue, setInputValue] = createSignal("Sample text");
	const [textareaValue, setTextareaValue] = createSignal(
		"This is a sample textarea.\n\nIt supports multiple lines.",
	);
	const [switchValue, setSwitchValue] = createSignal(false);
	const [colorValue, setColorValue] = createSignal("#2563eb");
	const [sliderValue, setSliderValue] = createSignal([40]);
	const [sliderRange, setSliderRange] = createSignal([20, 80]);
	const [selectValue, setSelectValue] = createSignal<string | undefined>(
		"option1",
	);
	const [selectSearch, setSelectSearch] = createSignal("");
	const [placeholderValue, setPlaceholderValue] = createSignal<
		string | undefined
	>();
	const [multipleValues, setMultipleValues] = createSignal<
		SelectMultipleOption[]
	>([multipleOptions[0] as SelectMultipleOption]);
	const [listValues, setListValues] = createSignal<SelectMultipleOption[]>([]);
	const [checkboxes, setCheckboxes] = createSignal<Record<string, boolean>>({});
	const [fieldValue, setFieldValue] = createSignal("#6633ee");
	const [jsonValue, setJsonValue] = createSignal('{\n\t"featured": true\n}');
	const [codeValue, setCodeValue] = createSignal("<h1>Hello</h1>");
	const [codeLanguage, setCodeLanguage] = createSignal("html");
	const [richTextValue, setRichTextValue] = createSignal<RichTextJSON>({
		type: "doc",
		content: [{ type: "paragraph" }],
	});
	const [modalOpen, setModalOpen] = createSignal(false);
	//* the size stays put while the modal animates out, so it cannot resize mid close
	const [modalSize, setModalSize] = createSignal<ModalSize>("md");
	const [confirmOpen, setConfirmOpen] = createSignal(false);
	const [drawerOpen, setDrawerOpen] = createSignal(false);
	const [drawerFull, setDrawerFull] = createSignal(false);
	const [drawerBottom, setDrawerBottom] = createSignal(false);
	const [tabKey, setTabKey] = createSignal("details");
	const [filtersOpen, setFiltersOpen] = createSignal(false);
	//* memory mode keeps the demos from writing to this page's own URL
	const queryState = useQueryState({
		mode: "memory",
		schema: {
			filters: { title: textFilter(), status: textFilter() },
			sorts: { name: sort(), createdAt: sort({ defaultValue: "desc" }) },
			pagination: pagination({ defaultPerPage: 10 }),
		},
	});

	// ----------------------------------------
	// Render
	return (
		<PageLayout.Root>
			<PageLayout.Header
				title={"Components"}
				description={
					"Everything exported from @lucidcms/admin/components, with each variant and size it supports."
				}
			/>
			<PageLayout.Body>
				<div class="flex-1 h-full p-4 md:p-6">
					{/* ---------------------------------------------- ActionMenu */}
					<InfoRow.Root
						title={"ActionMenu"}
						description={"actions, size, placement"}
					>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-col gap-2">
								<For each={ACTION_MENU_SIZES}>
									{(size) => (
										<Row label={`size="${size}"`}>
											<ActionMenu size={size} actions={demoActions} />
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Item states"}>
							<Row label="disabled, unavailable">
								<ActionMenu
									actions={[
										{ type: "button", label: "Edit", icon: "pen" },
										{
											type: "button",
											label: "Publish",
											icon: "check",
											disabled: true,
										},
										{
											type: "button",
											label: "Restore",
											icon: "restore",
											permission: false,
										},
									]}
								/>
							</Row>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Alert */}
					<InfoRow.Root title={"Alert"} description={"variant, appearance"}>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-2">
								<For each={ALERT_VARIANTS}>
									{(variant) => (
										<Alert variant={variant}>
											{`This is a ${variant} message.`}
										</Alert>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Appearances"}>
							<div class="flex flex-col items-start gap-2">
								<For each={ALERT_APPEARANCES}>
									{(appearance) => (
										<Alert variant="warning" appearance={appearance}>
											{`appearance="${appearance}"`}
										</Alert>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- AspectRatio */}
					<InfoRow.Root title={"AspectRatio"} description={"ratio"}>
						<InfoRow.Content title={"Ratios"}>
							<div class="flex flex-col gap-3">
								<For each={ASPECT_RATIOS}>
									{(ratio) => (
										<div class="max-w-64">
											<code class="text-xs text-muted">
												{`ratio="${ratio}"`}
											</code>
											<AspectRatio
												ratio={ratio}
												contentClass="rounded-md border border-border bg-card"
											/>
										</div>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Button */}
					<InfoRow.Root
						title={"Button"}
						description={"variant, size, shape, loading"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-2">
								<For each={BUTTON_VARIANTS}>
									{(variant) => (
										<Row label={`variant="${variant}"`}>
											<Button variant={variant} size="md">
												Button
											</Button>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-col gap-2">
								<For each={BUTTON_SIZES}>
									{(size) => (
										<Row label={`size="${size}"`}>
											<Button variant="primary" size={size}>
												Button
											</Button>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Shapes"}>
							<div class="flex flex-col gap-2">
								<For each={BUTTON_SHAPES}>
									{(shape) => (
										<Row label={`shape="${shape}"`}>
											<Button variant="primary" size="md" shape={shape}>
												{shape === "standard" ? "Button" : <TbOutlinePlus />}
											</Button>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Loading"}>
							<div class="flex flex-col gap-2">
								<For each={BUTTON_VARIANTS}>
									{(variant) => (
										<Row label={`variant="${variant}"`}>
											<Button variant={variant} size="md" loading>
												Button
											</Button>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Checkbox */}
					<InfoRow.Root
						title={"Checkbox"}
						description={"variant, description, errors"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-2">
								<For each={CHECKBOX_VARIANTS}>
									{(variant) => (
										<Row label={`variant="${variant}"`}>
											<Checkbox
												id={`checkbox-${variant}`}
												name={`checkbox-${variant}`}
												variant={variant}
												label="Delete nested media"
												value={checkboxes()[variant] ?? false}
												onChange={(value) =>
													setCheckboxes((prev) => ({
														...prev,
														[variant]: value,
													}))
												}
											/>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"With description and error"}>
							<Checkbox
								id="checkbox-described"
								name="checkbox-described"
								label="Delete nested media"
								description="Also removes everything inside this folder."
								errors={{ message: "You must confirm this before continuing." }}
								value={checkboxes().described ?? false}
								onChange={(value) =>
									setCheckboxes((prev) => ({ ...prev, described: value }))
								}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- CodeEditor */}
					<InfoRow.Root
						title={"CodeEditor"}
						description={"language, languages, lint, format"}
					>
						<InfoRow.Content title={"Single language, linted and formatted"}>
							<CodeEditor
								id="code-json"
								name="code-json"
								label="Payload"
								description="Reformats when it loses focus, and flags syntax errors."
								language="json"
								lint
								format
								value={jsonValue()}
								onChange={setJsonValue}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"With a language switcher"}>
							<CodeEditor
								id="code-multi"
								name="code-multi"
								label="Snippet"
								language={codeLanguage()}
								languages={["html", "css", "javascript", "json", "markdown"]}
								onLanguageChange={setCodeLanguage}
								value={codeValue()}
								onChange={setCodeValue}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- ColorPicker */}
					<InfoRow.Root
						title={"ColorPicker"}
						description={"presets, description, errors"}
					>
						<InfoRow.Content title={"Default"}>
							<ColorPicker
								id="color-default"
								name="color-default"
								label="Brand colour"
								value={colorValue()}
								onChange={setColorValue}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"With presets"}>
							<ColorPicker
								id="color-presets"
								name="color-presets"
								label="Brand colour"
								description="The swatch opens your browser's colour picker."
								presets={[
									"#0f172a",
									"#2563eb",
									"#16a34a",
									"#f59e0b",
									"#dc2626",
								]}
								value={colorValue()}
								onChange={setColorValue}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Copy */}
					<InfoRow.Root title={"Copy"} description={"Copy.Button, Copy.Input"}>
						<InfoRow.Content title={"Button"}>
							<div class="flex flex-col items-start gap-2">
								<Row label="value only">
									<Copy.Button value="https://example.com/media/hero.jpg" />
								</Row>
								<Row label="label">
									<Copy.Button
										value="https://example.com/media/hero.jpg"
										label="hero.jpg"
										class="text-xs"
									/>
								</Row>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Input"}>
							<Copy.Input value="lucid_sk_8f2b19c4a7" label="API key" />
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- DateText */}
					<InfoRow.Root
						title={"DateText"}
						description={"date, includeTime, dateOnly"}
					>
						<InfoRow.Content title={"Formats"}>
							<div class="flex flex-col gap-2">
								<Row label="date">
									<DateText date="2025-06-23T14:32:00.000Z" />
								</Row>
								<Row label="includeTime">
									<DateText
										date="2025-06-23T14:32:00.000Z"
										includeTime={true}
									/>
								</Row>
								<Row label="dateOnly">
									<DateText date="2025-06-23" dateOnly={true} />
								</Row>
								<Row label="date only, without the flag">
									<DateText date="2025-06-23" />
								</Row>
								<Row label="empty">
									<DateText date={null} />
								</Row>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- DetailsList */}
					<InfoRow.Root
						title={"DetailsList"}
						description={"items, variant, padding, layout"}
					>
						<InfoRow.Content title={"Card"}>
							<DetailsList
								items={[
									{ label: "Created at", value: "23 June 2025" },
									{ label: "Author", value: "Ada Lovelace" },
									{
										label: "Status",
										type: "pill",
										value: "Published",
										pillVariant: "success-subtle",
										pillSize: "xs",
									},
								]}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Columns, for drawers and page sections"}>
							<DetailsList
								layout="columns"
								items={[
									{ label: "Created at", value: "23 June 2025" },
									{ label: "Author", value: "Ada Lovelace" },
									{
										label: "Status",
										type: "pill",
										value: "Published",
										pillVariant: "success-subtle",
										pillSize: "xs",
									},
								]}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Small padding"}>
							<DetailsList
								padding="sm"
								items={[
									{ label: "Locale", value: "en-GB" },
									{ label: "Revision", value: 12 },
								]}
							/>
						</InfoRow.Content>
						<InfoRow.Content
							title={"Plain, for a card the caller already drew"}
						>
							<div class="rounded-md border border-border bg-card px-4 py-3">
								<p class="mb-2 text-sm font-semibold text-title">Deployment</p>
								<DetailsList
									variant="plain"
									items={[
										{ label: "Version", value: "1.4.0" },
										{
											label: "Reference",
											value: "9f2c1b7e-4d3a-44bb-a2f1-08c5d61e9a77",
											wrap: true,
										},
									]}
								/>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Drawer */}
					<InfoRow.Root
						title={"Drawer"}
						description={
							"Root, Header, Title, Description, Body, Footer, Actions"
						}
					>
						<InfoRow.Content title={"Sides and sizes"}>
							<div class="flex flex-wrap gap-2">
								<Button
									variant="outline"
									size="md"
									onClick={() => setDrawerOpen(true)}
								>
									side="right" size="md"
								</Button>
								<Button
									variant="outline"
									size="md"
									onClick={() => setDrawerFull(true)}
								>
									side="right" size="full"
								</Button>
								<Button
									variant="outline"
									size="md"
									onClick={() => setDrawerBottom(true)}
								>
									side="bottom"
								</Button>
							</div>
							<For
								each={
									[
										["right", "md", drawerOpen, setDrawerOpen],
										["right", "full", drawerFull, setDrawerFull],
										["bottom", "md", drawerBottom, setDrawerBottom],
									] as const
								}
							>
								{([side, size, open, setOpen]) => (
									<Drawer.Root
										open={open()}
										onOpenChange={setOpen}
										side={side}
										size={size}
									>
										<Drawer.Header>
											<Drawer.Title>{`${side} / ${size}`}</Drawer.Title>
											<Drawer.Description>
												Every region is a part you compose yourself.
											</Drawer.Description>
										</Drawer.Header>
										<Drawer.Body>
											<Input
												id={`drawer-${side}-${size}-name`}
												name="name"
												type="text"
												label="Name"
												value={inputValue()}
												onChange={setInputValue}
											/>
										</Drawer.Body>
										<Drawer.Footer>
											<Drawer.Actions>
												<Button
													variant="outline"
													size="md"
													onClick={() => setOpen(false)}
												>
													Cancel
												</Button>
												<Button variant="primary" size="md">
													Save
												</Button>
											</Drawer.Actions>
										</Drawer.Footer>
									</Drawer.Root>
								)}
							</For>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- EmptyState */}
					<InfoRow.Root
						title={"EmptyState"}
						description={"title, description, actions"}
					>
						<InfoRow.Content title={"Default"}>
							<EmptyState />
						</InfoRow.Content>
						<InfoRow.Content title={"With an action"}>
							<EmptyState
								title="No reports yet"
								description="Reports appear here once a run finishes."
								actions={
									<Button size="sm" onClick={() => undefined}>
										Run now
									</Button>
								}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- ErrorState */}
					<InfoRow.Root
						title={"ErrorState"}
						description={"icon, title, description, actions"}
					>
						<InfoRow.Content title={"Default"}>
							<ErrorState />
						</InfoRow.Content>
						<InfoRow.Content title={"With an icon and a way out"}>
							<ErrorState
								icon={<TbOutlineAlertTriangle />}
								title="Report unavailable"
								description="This report has been deleted."
								actions={
									<Link variant="primary" size="sm" href="/admin">
										Back to Home
									</Link>
								}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Field */}
					<InfoRow.Root
						title={"Field"}
						description={
							"Root, Label, Description, Error — for a control we do not ship"
						}
					>
						<InfoRow.Content title={"Wrapping your own control"}>
							<Field.Root id="field-colour" required={true}>
								<Field.Label>Brand colour</Field.Label>
								<input
									id="field-colour"
									type="color"
									value={fieldValue()}
									onInput={(event) => setFieldValue(event.currentTarget.value)}
									class="h-9 w-full rounded-md border border-border bg-input"
								/>
								<Field.Error />
								<Field.Description>
									Used across the public site.
								</Field.Description>
							</Field.Root>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- FilterPanel */}
					<InfoRow.Root
						title={"FilterPanel"}
						description={"fields, presets, embedded"}
					>
						<InfoRow.Content title={"Embedded"}>
							<FilterPanel
								open={true}
								onOpenChange={() => {}}
								subject="Pages"
								fields={demoFilterFields}
								queryState={queryState}
								embedded={true}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- FilterToggle */}
					<InfoRow.Root
						title={"FilterToggle"}
						description={"open, onOpenChange, active"}
					>
						<InfoRow.Content title={"Default"}>
							<div class="flex items-center gap-2">
								<FilterToggle
									open={filtersOpen()}
									onOpenChange={setFiltersOpen}
									queryState={queryState}
								/>
								<FilterToggle
									open={false}
									onOpenChange={() => {}}
									queryState={queryState}
									active={true}
								/>
								<FilterToggle
									open={false}
									onOpenChange={() => {}}
									queryState={queryState}
									disabled={true}
								/>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Grid */}
					<InfoRow.Root title={"Grid"} description={"columns"}>
						<InfoRow.Content title={"Columns"}>
							<div class="flex flex-col gap-4">
								<For each={GRID_COLUMNS}>
									{(columns) => (
										<div>
											<code class="text-xs text-muted">
												{`columns={${columns}}`}
											</code>
											<Grid columns={columns}>
												<Repeat count={columns}>
													{(index) => (
														<li class="rounded-md border border-border bg-card p-4 text-sm">
															{`Card ${index + 1}`}
														</li>
													)}
												</Repeat>
											</Grid>
										</div>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- HaloIcon */}
					<InfoRow.Root title={"HaloIcon"} description={"children"}>
						<InfoRow.Content title={"Icons"}>
							<div class="flex flex-wrap gap-3">
								<HaloIcon>
									<TbOutlineAlertTriangle />
								</HaloIcon>
								<HaloIcon>
									<TbOutlineLock />
								</HaloIcon>
								<HaloIcon>
									<TbOutlineLinkOff />
								</HaloIcon>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Image */}
					<InfoRow.Root title={"Image"} description={"src, alt, fit"}>
						<InfoRow.Content title={"Fit"}>
							<div class="flex gap-3">
								<div class="w-40">
									<code class="text-xs text-muted">fit="cover"</code>
									<AspectRatio
										ratio="1:1"
										contentClass="overflow-hidden rounded-md border border-border bg-white"
									>
										<Image src={textLogo} alt="" fit="cover" />
									</AspectRatio>
								</div>
								<div class="w-40">
									<code class="text-xs text-muted">fit="contain"</code>
									<AspectRatio
										ratio="1:1"
										contentClass="overflow-hidden rounded-md border border-border bg-white"
									>
										<Image src={textLogo} alt="" fit="contain" />
									</AspectRatio>
								</div>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Input */}
					<InfoRow.Root
						title={"Input"}
						description={"type, label, description, errors"}
					>
						<InfoRow.Content title={"Types"}>
							<div class="flex flex-col gap-3">
								<For each={INPUT_TYPES}>
									{(type) => (
										<Input
											id={`input-${type}`}
											name={`input-${type}`}
											type={type}
											label={`type="${type}"`}
											value={type === "color" ? "#6633ee" : inputValue()}
											onChange={setInputValue}
										/>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"With description and error"}>
							<Input
								id="input-described"
								name="input-described"
								type="text"
								label="Slug"
								description="Used in the page URL."
								errors={{ message: "That slug is already taken." }}
								value={inputValue()}
								onChange={setInputValue}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Kbd */}
					<InfoRow.Root
						title={"Kbd"}
						description={"variant — a key or key combination"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-2">
								<Row label={'variant="default"'}>
									<Kbd>⌘</Kbd>
									<Kbd>K</Kbd>
									<Kbd>esc</Kbd>
								</Row>
								<Row label={'variant="inverse"'}>
									<span class="flex items-center gap-1 rounded-md bg-secondary px-2 py-1">
										<Kbd variant="inverse">⌘</Kbd>
										<Kbd variant="inverse">K</Kbd>
									</span>
								</Row>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Link */}
					<InfoRow.Root
						title={"Link"}
						description={
							"variant, size, shape — a router anchor styled as a button"
						}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-2">
								<For each={LINK_VARIANTS}>
									{(variant) => (
										<Row label={`variant="${variant}"`}>
											<Link href="#" variant={variant} size="md">
												Link
											</Link>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-col gap-2">
								<For each={LINK_SIZES}>
									{(size) => (
										<Row label={`size="${size}"`}>
											<Link href="#" variant="primary" size={size}>
												Link
											</Link>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Shapes"}>
							<div class="flex flex-col gap-2">
								<For each={LINK_SHAPES}>
									{(shape) => (
										<Row label={`shape="${shape}"`}>
											<Link href="#" variant="primary" size="md" shape={shape}>
												{shape === "standard" ? "Link" : <TbOutlineX />}
											</Link>
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Menu */}
					<InfoRow.Root
						title={"Menu"}
						description={"items, checkboxes, radios, submenus"}
					>
						<InfoRow.Content title={"Items"}>
							<Menu.Root>
								<Menu.Trigger class="rounded-md border border-border bg-card px-3 py-1.5 text-sm">
									Open menu
								</Menu.Trigger>
								<Menu.Content>
									<Menu.Item icon={<TbOutlineEye />}>Preview</Menu.Item>
									<Menu.Item icon={<TbOutlinePencil />} end="⌘E">
										Edit
									</Menu.Item>
									<Menu.Item selected={true}>Current view</Menu.Item>
									<Menu.Item disabled={true}>Publish</Menu.Item>
									<Menu.Item unavailable={true}>Restore</Menu.Item>
									<Menu.Separator />
									<Menu.Item variant="danger" icon={<TbOutlineTrash />}>
										Delete
									</Menu.Item>
								</Menu.Content>
							</Menu.Root>
						</InfoRow.Content>
						<InfoRow.Content title={"Checkboxes, radios and submenus"}>
							<Menu.Root>
								<Menu.Trigger class="rounded-md border border-border bg-card px-3 py-1.5 text-sm">
									View options
								</Menu.Trigger>
								<Menu.Content dividers={false}>
									<Menu.Label>Columns</Menu.Label>
									<Menu.CheckboxItem
										checked={switchValue()}
										onChange={setSwitchValue}
									>
										Author
									</Menu.CheckboxItem>
									<Menu.CheckboxItem checked={true} onChange={() => {}}>
										Created at
									</Menu.CheckboxItem>
									<Menu.Separator />
									<Menu.Label>Density</Menu.Label>
									<Menu.RadioGroup value={tabKey()} onChange={setTabKey}>
										<Menu.RadioItem value="details">Comfortable</Menu.RadioItem>
										<Menu.RadioItem value="history">Compact</Menu.RadioItem>
									</Menu.RadioGroup>
									<Menu.Separator />
									<Menu.Sub label="Export">
										<Menu.Item>CSV</Menu.Item>
										<Menu.Item>JSON</Menu.Item>
									</Menu.Sub>
								</Menu.Content>
							</Menu.Root>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Modal */}
					<InfoRow.Root
						title={"Modal"}
						description={
							"Root, Header, Title, Description, Body, Footer, Actions, Confirm"
						}
					>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-wrap gap-2">
								<For each={["sm", "md", "lg"] as const}>
									{(size) => (
										<Button
											variant="outline"
											size="md"
											onClick={() => {
												setModalSize(size);
												setModalOpen(true);
											}}
										>
											size="{size}"
										</Button>
									)}
								</For>
							</div>
							<Modal.Root
								open={modalOpen()}
								onOpenChange={setModalOpen}
								size={modalSize()}
							>
								<Modal.Header>
									<Modal.Title>{`size="${modalSize()}"`}</Modal.Title>
									<Modal.Description>
										Every region is a part you compose yourself.
									</Modal.Description>
								</Modal.Header>
								<Modal.Body>
									<Textarea
										id="modal-notes"
										name="notes"
										label="Notes"
										value={textareaValue()}
										onChange={setTextareaValue}
										rows={3}
									/>
								</Modal.Body>
								<Modal.Footer>
									<Modal.Actions>
										<Button
											variant="outline"
											size="md"
											onClick={() => setModalOpen(false)}
										>
											Cancel
										</Button>
										<Button variant="primary" size="md">
											Save
										</Button>
									</Modal.Actions>
								</Modal.Footer>
							</Modal.Root>
						</InfoRow.Content>
						<InfoRow.Content title={"Confirm"}>
							<Button
								variant="danger"
								size="md"
								onClick={() => setConfirmOpen(true)}
							>
								Delete page
							</Button>
							<Modal.Confirm
								open={confirmOpen()}
								onOpenChange={setConfirmOpen}
								title="Delete this page?"
								description="This cannot be undone."
								confirmLabel="Delete"
								onConfirm={() => setConfirmOpen(false)}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- InfoRow */}
					<InfoRow.Root
						title={"InfoRow"}
						description={"Root, Content, align, actions, loading"}
					>
						<InfoRow.Content title={"A row of cards"}>
							<p class="text-sm">
								Every row on this page is an InfoRow.Root with one
								InfoRow.Content per card.
							</p>
						</InfoRow.Content>
						<InfoRow.Content
							title={"With actions"}
							description={"align controls where they sit against the title."}
							align="center"
							actions={
								<Button variant="outline" size="sm">
									Change
								</Button>
							}
						/>
					</InfoRow.Root>

					{/* ---------------------------------------------- PageLayout */}
					<InfoRow.Root title={"PageLayout"} description={"Root, Header, Body"}>
						<InfoRow.Content title={"A page"}>
							<p class="mb-3 text-sm">
								Root stacks whatever you give it. Anything before the header is
								a top bar, anything after the body is pinned beneath it, and
								Body is the part that grows.
							</p>
							<div class="overflow-hidden rounded-md border border-border">
								<PageLayout.Header
									title="Reports"
									description="Everything the crawler has found."
									actions={
										<Button variant="primary" size="sm">
											Run now
										</Button>
									}
								/>
								<PageLayout.Body padding="md">
									<p class="text-sm">Body</p>
								</PageLayout.Body>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"A header with a second row"}>
							<div class="overflow-hidden rounded-md border border-border">
								<PageLayout.Header title="Settings">
									<div class="px-4 pb-4 md:px-6">
										<Pill variant="primary-subtle">Tabs go here</Pill>
									</div>
								</PageLayout.Header>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Pagination */}
					<InfoRow.Root
						title={"Pagination"}
						description={"variant, padding, hideWhenEmpty"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-4">
								<For each={PAGINATION_VARIANTS}>
									{(variant) => (
										<div>
											<code class="text-xs text-muted">
												{`variant="${variant}"`}
											</code>
											<Pagination
												variant={variant}
												padding="sm"
												queryState={queryState}
												pagination={{
													currentPage: 2,
													perPage: 10,
													total: 48,
													lastPage: 5,
												}}
											/>
										</div>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- PerPageSelect */}
					<InfoRow.Root title={"PerPageSelect"} description={"options"}>
						<InfoRow.Content title={"Default"}>
							<div class="flex items-center gap-2">
								<PerPageSelect queryState={queryState} />
								<PerPageSelect queryState={queryState} options={[5, 15, 30]} />
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Pill */}
					<InfoRow.Root
						title={"Pill"}
						description={"variant, size, as, tooltip"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-wrap items-center gap-2">
								<For each={PILL_VARIANTS}>
									{(variant) => <Pill variant={variant}>{variant}</Pill>}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-wrap items-center gap-2">
								<For each={PILL_SIZES}>
									{(size) => (
										<Pill variant="primary-subtle" size={size}>
											{`size="${size}"`}
										</Pill>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"As a button"}>
							<Pill as="button" variant="outline" tooltip="Clears the filter">
								Clear filter
							</Pill>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- ProgressBar */}
					<InfoRow.Root
						title={"ProgressBar"}
						description={"variant, size, square, labels"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-4">
								<For each={PROGRESS_BAR_VARIANTS}>
									{(variant) => (
										<div>
											<code class="text-xs text-muted">{`variant="${variant}"`}</code>
											<ProgressBar class="mt-1" variant={variant} value={95} />
										</div>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-col gap-4">
								<For each={PROGRESS_BAR_SIZES}>
									{(size) => (
										<div>
											<code class="text-xs text-muted">{`size="${size}"`}</code>
											<ProgressBar class="mt-1" size={size} value={60} />
										</div>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Square corners"}>
							<div class="overflow-hidden rounded-md border border-border">
								<div class="bg-card p-4 text-sm">
									Sits flush against the edge of a card.
								</div>
								<ProgressBar value={40} size="md" square />
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Reacting to the value"}>
							<p class="mb-3 text-sm">
								The bar has no thresholds of its own, so switch the variant
								where you know what the number means. Drag to pass 90%.
							</p>
							<Slider
								id="progress-demo"
								name="progress-demo"
								value={sliderValue()}
								onChange={setSliderValue}
								min={0}
								max={100}
								step={1}
							/>
							<ProgressBar
								class="mt-3"
								value={sliderValue()[0] ?? 0}
								variant={(sliderValue()[0] ?? 0) > 90 ? "danger" : "primary"}
								labels={{ start: `${sliderValue()[0] ?? 0}% used` }}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- QueryBoundary */}
					<InfoRow.Root
						title={"QueryBoundary"}
						description={
							"loading, loadingFallback, error, empty, appearance, onRetry"
						}
					>
						<InfoRow.Content title={"Loading"}>
							<QueryBoundary loading={true}>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content title={"Error"}>
							<QueryBoundary error={true}>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content title={"Inline error"}>
							<QueryBoundary
								error={true}
								appearance="inline"
								onRetry={() => {}}
							>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content title={"Inline empty"}>
							<QueryBoundary
								empty={true}
								appearance="inline"
								emptyFallback={
									<StateNote>Nothing has been added yet.</StateNote>
								}
							>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content padding="none">
							<QueryBoundary
								error={true}
								appearance="contained"
								onRetry={() => {}}
							>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content padding="none">
							<QueryBoundary
								empty={true}
								appearance="contained"
								emptyFallback={
									<CardState
										icon={<TbOutlineKey />}
										title="No API Keys"
										description="Keys you create appear here."
									/>
								}
							>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content title={"Empty"}>
							<QueryBoundary empty={true}>
								<span />
							</QueryBoundary>
						</InfoRow.Content>
						<InfoRow.Content title={"Content"}>
							<QueryBoundary>
								<p class="text-sm">The list renders here.</p>
							</QueryBoundary>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- QuerySort */}
					<InfoRow.Root title={"QuerySort"} description={"sorts"}>
						<InfoRow.Content title={"Default"}>
							<div class="flex items-center gap-2">
								<QuerySort sorts={demoSorts} queryState={queryState} />
								<QuerySort
									sorts={demoSorts}
									queryState={queryState}
									disabled={true}
								/>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- QueryToolbar */}
					<InfoRow.Root
						title={"QueryToolbar"}
						description={"filterFields, sorts, perPage, padding"}
					>
						<InfoRow.Content title={"Full toolbar"}>
							<div class="rounded-md border border-border bg-card">
								<QueryToolbar
									queryState={queryState}
									filterSubject="Pages"
									filterFields={demoFilterFields}
									sorts={demoSorts}
									perPage={true}
									onRefresh={() => {}}
								/>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Small padding, sort only"}>
							<div class="rounded-md border border-border bg-card">
								<QueryToolbar
									queryState={queryState}
									padding="sm"
									sorts={demoSorts}
								/>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- RichText */}
					<InfoRow.Root
						title={"RichText"}
						description={"every control is on unless you turn it off"}
					>
						<InfoRow.Content title={"Full toolbar"}>
							<RichText
								id="rich-text"
								name="rich-text"
								label="Body"
								placeholder="Start writing..."
								value={richTextValue()}
								onChange={setRichTextValue}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"No controls at all"}>
							<RichText
								id="rich-text-bare"
								name="rich-text-bare"
								label="Plain text"
								placeholder="No toolbar, and no selection pill either..."
								headings={false}
								bold={false}
								italic={false}
								underline={false}
								strikethrough={false}
								bulletList={false}
								orderedList={false}
								clearFormatting={false}
								links={false}
								value={richTextValue()}
								onChange={setRichTextValue}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Trimmed down, as a comment box"}>
							<RichText
								id="rich-text-comment"
								name="rich-text-comment"
								label="Comment"
								placeholder="Leave a comment..."
								description="Headings, underline and strikethrough turned off."
								headings={false}
								underline={false}
								strikethrough={false}
								value={richTextValue()}
								onChange={setRichTextValue}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- SectionHeading */}
					<InfoRow.Root
						title={"SectionHeading"}
						description={"title, description, level, actions"}
					>
						<InfoRow.Content title={"Default"}>
							<SectionHeading
								title="Access"
								description="Who can open this document."
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"With actions"}>
							<SectionHeading
								title="Members"
								level={3}
								actions={
									<Button variant="outline" size="sm">
										Invite
									</Button>
								}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Select */}
					<InfoRow.Root
						title={"Select"}
						description={"size, clearable, search, placeholder"}
					>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-col gap-3">
								<For each={SELECT_SIZES}>
									{(size) => (
										<Select
											id={`select-${size}`}
											name={`select-${size}`}
											size={size}
											label={`size="${size}"`}
											value={selectValue()}
											onChange={setSelectValue}
											options={selectOptions}
										/>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content
							title={"Clearable, searchable, custom placeholder"}
						>
							<div class="flex flex-col gap-3">
								<Select
									id="select-clearable"
									name="select-clearable"
									label="clearable"
									clearable={true}
									value={selectValue()}
									onChange={setSelectValue}
									options={selectOptions}
								/>
								<Select
									id="select-search"
									name="select-search"
									label="search"
									value={selectValue()}
									onChange={setSelectValue}
									options={selectOptions}
									search={{
										value: selectSearch(),
										onChange: setSelectSearch,
									}}
								/>
								<Select
									id="select-placeholder"
									name="select-placeholder"
									label={'placeholder="Pick a status"'}
									placeholder="Pick a status"
									value={placeholderValue()}
									onChange={setPlaceholderValue}
									options={selectOptions}
								/>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- SelectMultiple */}
					<InfoRow.Root title={"SelectMultiple"} description={"variant"}>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-3">
								<For each={SELECT_MULTIPLE_VARIANTS}>
									{(variant) => (
										<SelectMultiple
											id={`select-multiple-${variant}`}
											name={`select-multiple-${variant}`}
											variant={variant}
											label={`variant="${variant}"`}
											placeholder="Choose roles"
											values={
												variant === "list" ? listValues() : multipleValues()
											}
											onChange={
												variant === "list" ? setListValues : setMultipleValues
											}
											options={multipleOptions}
										/>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Skeleton */}
					<InfoRow.Root
						title={"Skeleton"}
						description={"children, plus the .skeleton class"}
					>
						<InfoRow.Content title={"Default"}>
							<Skeleton />
						</InfoRow.Content>
						<InfoRow.Content title={"Shaped like the content"}>
							<Skeleton class="flex items-center gap-3">
								<span class="skeleton block size-9 shrink-0" />
								<div class="grow">
									<div class="text-sm">
										<span class="skeleton block w-40">&nbsp;</span>
									</div>
									<div class="mt-0.5 text-xs">
										<span class="skeleton block w-64 max-w-full">&nbsp;</span>
									</div>
								</div>
							</Skeleton>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Slider */}
					<InfoRow.Root
						title={"Slider"}
						description={"min, max, step, thumbs, description, errors"}
					>
						<InfoRow.Content title={"Default"}>
							<Slider
								id="slider-default"
								name="slider-default"
								label="Quality"
								value={sliderValue()}
								onChange={setSliderValue}
								min={0}
								max={100}
								step={5}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Two thumbs"}>
							<Slider
								id="slider-range"
								name="slider-range"
								label="Price range"
								description="Drag either end, or type a value."
								value={sliderRange()}
								onChange={setSliderRange}
								min={0}
								max={100}
								step={10}
								thumbs={2}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Spinner */}
					<InfoRow.Root title={"Spinner"} description={"size"}>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-wrap items-center gap-4">
								<For each={SPINNER_SIZES}>
									{(size) => (
										<Row label={`size="${size}"`}>
											<Spinner size={size} />
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- StatusIndicator */}
					<InfoRow.Root
						title={"StatusIndicator"}
						description={"variant, size, label"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-wrap items-center gap-4">
								<For each={STATUS_INDICATOR_VARIANTS}>
									{(variant) => (
										<Row label={`variant="${variant}"`}>
											<StatusIndicator variant={variant} />
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-wrap items-center gap-4">
								<For each={STATUS_INDICATOR_SIZES}>
									{(size) => (
										<Row label={`size="${size}"`}>
											<StatusIndicator variant="success-subtle" size={size} />
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Switch */}
					<InfoRow.Root title={"Switch"} description={"trueLabel, falseLabel"}>
						<InfoRow.Content title={"Default"}>
							<Switch
								id="switch-default"
								name="switch-default"
								label="Published"
								value={switchValue()}
								onChange={setSwitchValue}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Custom state wording"}>
							<Switch
								id="switch-states"
								name="switch-states"
								label="Visibility"
								trueLabel="Live"
								falseLabel="Draft"
								value={switchValue()}
								onChange={setSwitchValue}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Table */}
					<InfoRow.Root
						title={"Table"}
						description={"columns, rows, cells, selection, loading, stale"}
					>
						<InfoRow.Content title={"Rows and cells"}>
							<Table.Root
								id="components.table.demo"
								rowCount={demoRows.length}
								queryState={queryState}
								columns={[
									{ key: "name", label: "Name", sortable: true },
									{ key: "status", label: "Status" },
									{ key: "createdAt", label: "Created at", sortable: true },
								]}
							>
								<For keyed={false} each={demoRows}>
									{(row, index) => (
										<Table.Row index={index} actions={demoActions}>
											<Table.Text column="name" text={row().name} />
											<Table.Pill
												column="status"
												text={row().status}
												variant={
													row().status === "Published"
														? "success-subtle"
														: "neutral"
												}
											/>
											<Table.Date column="createdAt" date={row().createdAt} />
										</Table.Row>
									)}
								</For>
							</Table.Root>
						</InfoRow.Content>
						<InfoRow.Content title={"Selectable"}>
							<Table.Root
								id="components.table.selectable"
								rowCount={demoRows.length}
								data={demoRows}
								selection={tableSelection}
								allowDelete={true}
								onDeleteRows={async () => {}}
								columns={[
									{ key: "name", label: "Name" },
									{ key: "status", label: "Status" },
								]}
							>
								<For keyed={false} each={demoRows}>
									{(row, index) => (
										<Table.Row index={index}>
											<Table.Text column="name" text={row().name} />
											<Table.Text column="status" text={row().status} />
										</Table.Row>
									)}
								</For>
							</Table.Root>
						</InfoRow.Content>
						<InfoRow.Content title={"Loading"}>
							<Table.Root
								id="components.table.loading"
								rowCount={0}
								loading={true}
								loadingRows={3}
								columns={[
									{ key: "name", label: "Name" },
									{ key: "status", label: "Status" },
								]}
							>
								<span />
							</Table.Root>
						</InfoRow.Content>
						<InfoRow.Content title={"Stale"}>
							<Table.Root
								id="components.table.stale"
								rowCount={demoRows.length}
								stale={true}
								columns={[
									{ key: "name", label: "Name" },
									{ key: "status", label: "Status" },
								]}
							>
								<For keyed={false} each={demoRows}>
									{(row, index) => (
										<Table.Row index={index}>
											<Table.Text column="name" text={row().name} />
											<Table.Text column="status" text={row().status} />
										</Table.Row>
									)}
								</For>
							</Table.Root>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Tabs */}
					<InfoRow.Root
						title={"Tabs"}
						description={"variant, fullWidth, stretch, Tabs.Nav"}
					>
						<InfoRow.Content title={"Default"}>
							<Tabs.Root
								value={tabKey()}
								onChange={setTabKey}
								items={[
									{ value: "details", label: "Details" },
									{ value: "history", label: "History" },
									{ value: "settings", label: "Settings" },
								]}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Stretched"}>
							<Tabs.Root
								stretch={true}
								value={tabKey()}
								onChange={setTabKey}
								items={[
									{ value: "details", label: "Details" },
									{ value: "history", label: "History" },
								]}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Disabled item"}>
							<Tabs.Root
								value={tabKey()}
								onChange={setTabKey}
								items={[
									{ value: "details", label: "Details" },
									{ value: "history", label: "History", disabled: true },
								]}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"Underline"}>
							<Tabs.Root
								variant="underline"
								value={tabKey()}
								onChange={setTabKey}
								items={[
									{ value: "details", label: "Details" },
									{ value: "history", label: "History" },
									{ value: "settings", label: "Settings" },
								]}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Textarea */}
					<InfoRow.Root
						title={"Textarea"}
						description={"label, description, errors, rows"}
					>
						<InfoRow.Content title={"Default"}>
							<Textarea
								id="textarea-default"
								name="textarea-default"
								label="Summary"
								value={textareaValue()}
								onChange={setTextareaValue}
							/>
						</InfoRow.Content>
						<InfoRow.Content title={"With description and error"}>
							<Textarea
								id="textarea-described"
								name="textarea-described"
								label="Summary"
								description="Shown in listings and search results."
								errors={{ message: "Keep this under 160 characters." }}
								rows={3}
								value={textareaValue()}
								onChange={setTextareaValue}
							/>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- Tooltip */}
					<InfoRow.Root
						title={"Tooltip"}
						description={
							"content, shortcut, placement, as — a hint on hover or keyboard focus"
						}
					>
						<InfoRow.Content title={"On a button"}>
							<div class="flex flex-col gap-2">
								<Row label={"Button tooltip"}>
									<Button
										variant="outline"
										size="sm"
										tooltip="Refresh the list"
									>
										Refresh
									</Button>
								</Row>
								<Row label={"shortcut"}>
									<Button
										variant="outline"
										size="sm"
										shape="square"
										tooltip="Edit"
										shortcut="E"
									>
										<TbOutlinePencil />
									</Button>
								</Row>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Placements"}>
							<div class="flex flex-wrap items-center gap-2">
								<For each={TOOLTIP_PLACEMENTS}>
									{(placement) => (
										<Tooltip
											content={`placement="${placement}"`}
											placement={placement}
											class="rounded-md border border-border bg-card px-3 py-1.5 text-sm hover:bg-card-hover focus-ring"
										>
											{placement}
										</Tooltip>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"As a span"}>
							<Tooltip
								as="span"
								content="Shown for text that isn't a control"
								class="text-sm text-body underline decoration-dotted underline-offset-4"
							>
								Hover this text
							</Tooltip>
						</InfoRow.Content>
					</InfoRow.Root>

					{/* ---------------------------------------------- UserDisplay */}
					<InfoRow.Root
						title={"UserDisplay"}
						description={"variant, size, nameFormat"}
					>
						<InfoRow.Content title={"Variants"}>
							<div class="flex flex-col gap-2">
								<For each={USER_DISPLAY_VARIANTS}>
									{(variant) => (
										<Row label={`variant="${variant}"`}>
											<UserDisplay user={demoUser} variant={variant} />
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Sizes"}>
							<div class="flex flex-col gap-2">
								<For each={USER_DISPLAY_SIZES}>
									{(size) => (
										<Row label={`size="${size}"`}>
											<UserDisplay user={demoUser} variant="icon" size={size} />
										</Row>
									)}
								</For>
							</div>
						</InfoRow.Content>
						<InfoRow.Content title={"Name formats"}>
							<div class="flex flex-col gap-2">
								<Row label='nameFormat="username-and-name"'>
									<UserDisplay user={demoUser} nameFormat="username-and-name" />
								</Row>
								<Row label='nameFormat="username"'>
									<UserDisplay user={demoUser} nameFormat="username" />
								</Row>
								<Row label='nameFormat="name"'>
									<UserDisplay user={demoUser} nameFormat="name" />
								</Row>
								<Row label="email fallback">
									<UserDisplay user={{ email: "ada@example.com" }} />
								</Row>
							</div>
						</InfoRow.Content>
					</InfoRow.Root>
				</div>
			</PageLayout.Body>
		</PageLayout.Root>
	);
};

export default ComponentLibraryPage;
