import type { RichTextJSON } from "@lucidcms/richtext";
import type { ErrorResult, FieldError } from "@types";
import classnames from "classnames";
import {
	type Accessor,
	type Component,
	createMemo,
	createSignal,
	Show,
} from "solid-js";
import Button from "@/components/Button/Button";
import Drawer from "@/components/Drawer/Drawer";
import { FieldFeedback } from "@/components/FieldFeedback/FieldFeedback";
import { FormLabel } from "@/components/FormLabel/FormLabel";
import T from "@/translations";
import { normalizeFieldErrors } from "@/utils/error-helpers";
import { richTextHasContent } from "./helpers";
import Toolbar from "./parts/Toolbar";
import type { RichTextOptions } from "./types";
import useEditor from "./useEditor";

export type { RichTextOptions } from "./types";

export interface DocumentRichTextProps {
	id: string;
	value: RichTextJSON | null | undefined;
	onChange: (_value: RichTextJSON) => void;
	copy?: {
		label?: string;
		placeholder?: string;
		describedBy?: string;
	};
	required?: boolean;
	disabled?: boolean;
	errors?: ErrorResult | FieldError | FieldError[];
	localised?: boolean;
	altLocaleError?: boolean;
	fieldColumnIsMissing?: boolean;
	options?: RichTextOptions;
	translations?: {
		value: (locale: string) => RichTextJSON | null | undefined;
		onChange: (value: RichTextJSON, locale: string) => void;
	};
	onFullscreenChange?: (fullscreen: boolean) => void;
}

interface EditorFieldProps extends Omit<DocumentRichTextProps, "translations"> {
	fullscreen: boolean;
	onFullscreenChange: (fullscreen: boolean) => void;
}

const EditorField: Component<EditorFieldProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const { editor, focused, setContainer } = useEditor({
		get value() {
			return props.value ?? null;
		},
		onChange: (value) => props.onChange(value),
		get disabled() {
			return props.disabled;
		},
		get options() {
			return props.options;
		},
		//* the label and placeholder sit beside the editable area, so it is named directly
		get label() {
			return props.copy?.label ?? props.copy?.placeholder;
		},
	});

	// ----------------------------------------
	// Memos
	const seamless = createMemo(() => props.options?.appearance === "seamless");
	const showPlaceholder = createMemo(
		() => seamless() && !richTextHasContent(props.value),
	);
	const hasErrors = createMemo(() => {
		if (!props.errors) return false;
		if (normalizeFieldErrors(props.errors).length > 0) return true;
		return !Array.isArray(props.errors) && props.errors.message !== undefined;
	});

	// ----------------------------------------
	// Render
	return (
		<div class={"w-full max-w-full"}>
			<Show when={!seamless()}>
				<div class="relative">
					<FormLabel
						id={props.id}
						label={props.copy?.label}
						description={props.copy?.describedBy}
						focused={focused()}
						required={props.required}
						theme="basic"
						altLocaleError={props.altLocaleError}
						localised={props.localised}
						fieldColumnIsMissing={props.fieldColumnIsMissing}
					/>
				</div>
			</Show>
			<div
				class={classnames("relative overflow-hidden transition-colors", {
					"rounded-md border border-border bg-input focus-field": !seamless(),
					"bg-transparent": seamless(),
					"border-border border-b": seamless() && hasErrors(),
					"cursor-not-allowed opacity-80 pointer-events-none": props.disabled,
				})}
			>
				<Show when={editor()}>
					{(instance) => (
						<Toolbar
							editor={instance()}
							disabled={props.disabled}
							options={props.options}
							fullscreen={props.fullscreen}
							onFullscreenChange={props.onFullscreenChange}
						/>
					)}
				</Show>
				<div class="relative">
					<Show when={showPlaceholder()}>
						<div class="pointer-events-none absolute top-3 left-0 z-10 text-sm text-muted">
							{props.copy?.placeholder || T()("editor.rich.text.placeholder")}
						</div>
					</Show>
					<div data-owns-undo id={props.id} ref={setContainer} />
				</div>
			</div>
			<FieldFeedback
				id={props.id}
				describedBy={seamless() ? undefined : props.copy?.describedBy}
				errors={props.errors}
			/>
		</div>
	);
};

const FullscreenEditor: Component<{
	props: DocumentRichTextProps;
	contentLocale: Accessor<string | undefined>;
	onClose: () => void;
}> = (fullscreenProps) => {
	// ----------------------------------------
	// Memos
	const locale = createMemo(
		() =>
			fullscreenProps.contentLocale() ??
			fullscreenProps.props.options?.locale ??
			"",
	);
	const value = createMemo(() =>
		fullscreenProps.props.translations
			? fullscreenProps.props.translations.value(locale())
			: fullscreenProps.props.value,
	);
	const options = createMemo<RichTextOptions>(() => ({
		...fullscreenProps.props.options,
		appearance: "seamless",
		locale: locale(),
	}));

	// ----------------------------------------
	// Render
	return (
		<Show when={locale() || "__default"} keyed>
			{(localeKey) => (
				<EditorField
					{...fullscreenProps.props}
					value={value()}
					onChange={(nextValue) => {
						if (fullscreenProps.props.translations) {
							fullscreenProps.props.translations.onChange(
								nextValue,
								localeKey === "__default" ? "" : localeKey,
							);
							return;
						}
						fullscreenProps.props.onChange(nextValue);
					}}
					options={options()}
					fullscreen={true}
					onFullscreenChange={(open) => {
						if (!open) fullscreenProps.onClose();
					}}
				/>
			)}
		</Show>
	);
};

export const DocumentRichText: Component<DocumentRichTextProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const [fullscreen, setFullscreen] = createSignal(false);

	// ----------------------------------------
	// Functions
	const setFullscreenState = (open: boolean) => {
		setFullscreen(open);
		props.onFullscreenChange?.(open);
	};

	// ----------------------------------------
	// Render
	return (
		<>
			<Show when={!fullscreen()}>
				<Show when={props.options?.locale || "__default"} keyed>
					{(_locale) => (
						<EditorField
							{...props}
							fullscreen={false}
							onFullscreenChange={setFullscreenState}
						/>
					)}
				</Show>
			</Show>
			<Drawer.Root
				open={fullscreen()}
				onOpenChange={setFullscreenState}
				side="bottom"
				size="full"
				zIndex={60}
			>
				{(contentLocale) => (
					<>
						<Drawer.Header>
							<Drawer.Title>{props.copy?.label}</Drawer.Title>
						</Drawer.Header>
						<Drawer.Body>
							<FullscreenEditor
								props={props}
								contentLocale={() => contentLocale() ?? props.options?.locale}
								onClose={() => setFullscreenState(false)}
							/>
						</Drawer.Body>
						<Drawer.Footer>
							<Drawer.Actions>
								<Button
									size="md"
									variant="outline"
									onClick={() => setFullscreenState(false)}
								>
									{T()("common.done")}
								</Button>
							</Drawer.Actions>
						</Drawer.Footer>
					</>
				)}
			</Drawer.Root>
		</>
	);
};
