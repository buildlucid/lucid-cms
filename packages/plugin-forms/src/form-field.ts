import type {
	FormFieldInput,
	FormFieldOptionInput,
	FormFieldSettings,
	FormFieldSharedOptions,
} from "./types.js";

type TextOptions = FormFieldSharedOptions & {
	/** The most characters an answer may have. */
	maxLength?: number;
};

type ChoiceOptions = Omit<FormFieldSharedOptions, "default"> & {
	options: FormFieldOptionInput[];
};

/**
 * Describes the fields of a form defined in code. The first argument is the field's key, unique within the form, which identifies its answer in submissions and emails.
 *
 * @example
 * ```ts
 * const fields = [
 * 	formField.text("name", { label: "Name", required: true, width: 6 }),
 * 	formField.select("topic", {
 * 		label: "Topic",
 * 		options: [
 * 			{ label: "Sales", value: "sales" },
 * 			{ label: "Support", value: "support" },
 * 		],
 * 	}),
 * ];
 * ```
 */
const formField = {
	/** One line of text. */
	text: (key: string, options?: TextOptions): FormFieldInput => ({
		type: "text",
		key,
		options,
	}),
	/** Several lines of text. */
	textarea: (
		key: string,
		options?: TextOptions & { rows?: number },
	): FormFieldInput => ({ type: "textarea", key, options }),
	/** An email address. */
	email: (key: string, options?: FormFieldSharedOptions): FormFieldInput => ({
		type: "email",
		key,
		options,
	}),
	/** A phone number. */
	phone: (key: string, options?: FormFieldSharedOptions): FormFieldInput => ({
		type: "phone",
		key,
		options,
	}),
	/** A web address beginning with http:// or https://. */
	url: (key: string, options?: FormFieldSharedOptions): FormFieldInput => ({
		type: "url",
		key,
		options,
	}),
	/** A number, within `min` and `max` when given. */
	number: (
		key: string,
		options?: FormFieldSharedOptions & {
			min?: number;
			max?: number;
			step?: number;
		},
	): FormFieldInput => ({ type: "number", key, options }),
	/** One choice from a dropdown. */
	select: (key: string, options: ChoiceOptions): FormFieldInput => ({
		type: "select",
		key,
		options,
	}),
	/** One choice from a list of radio buttons. */
	radio: (
		key: string,
		options: Omit<ChoiceOptions, "placeholder">,
	): FormFieldInput => ({ type: "radio", key, options }),
	/** Any number of choices from a list of checkboxes. */
	checkboxes: (
		key: string,
		options: Omit<ChoiceOptions, "placeholder">,
	): FormFieldInput => ({ type: "checkboxes", key, options }),
	/** One box to tick, such as agreeing to terms. */
	checkbox: (
		key: string,
		options?: Omit<FormFieldSharedOptions, "placeholder" | "default">,
	): FormFieldInput => ({ type: "checkbox", key, options }),
	/** A calendar date. */
	date: (
		key: string,
		options?: Omit<FormFieldSharedOptions, "placeholder">,
	): FormFieldInput => ({ type: "date", key, options }),
	/** A value visitors don't see, sent with the form. */
	hidden: (
		key: string,
		options?: Pick<FormFieldSharedOptions, "label" | "default">,
	): FormFieldInput => ({ type: "hidden", key, options }),
	/** Files visitors attach, stored as private media unless `public` is set. */
	upload: (
		key: string,
		options?: Omit<FormFieldSharedOptions, "placeholder" | "default"> & {
			/** File extensions to take, such as `["pdf", "png"]`. Defaults to common documents and images. */
			accept?: string[];
			/** Defaults to 1. */
			maxFiles?: number;
			/** The largest file to take, in megabytes. Defaults to the config's `media.limits.uploadBytes`. */
			maxSizeMb?: number;
			/** Store files where anyone with their URL can read them. Defaults to false. */
			public?: boolean;
		},
	): FormFieldInput => ({ type: "upload", key, options }),
	/** A field of one of the plugin's `fieldTypes`, with its settings beside the shared ones. */
	custom: (
		type: string,
		key: string,
		options?: FormFieldSharedOptions & FormFieldSettings,
	): FormFieldInput => ({ type, key, options }),
};

export default formField;
