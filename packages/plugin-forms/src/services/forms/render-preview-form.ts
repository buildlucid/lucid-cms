import escapeHtml from "../../shared/escape-html.js";
import writeAttributes from "../../shared/write-attributes.js";
import type { FormField } from "../../types.js";
import type { PreviewForm } from "./read-preview-form.js";

/** Renders editor preview controls without submission limits. */
const renderControl = (formField: FormField, id: string): string => {
	switch (formField.control) {
		case "checkbox":
			return `<input${writeAttributes({ id, type: "checkbox" })}>`;
		case "radio":
		case "checkboxes": {
			const type = formField.control === "radio" ? "radio" : "checkbox";
			return formField.options
				.map(
					(option, index) =>
						`<label${writeAttributes({ "data-option": true, for: `${id}-${index}` })}><input${writeAttributes({ id: `${id}-${index}`, type, name: id })}> ${escapeHtml(option.label)}</label>`,
				)
				.join("");
		}
		case "textarea":
			return `<textarea${writeAttributes({ id, rows: formField.rows ?? 5, placeholder: formField.placeholder })}>${escapeHtml(formField.defaultValue ?? "")}</textarea>`;
		case "select": {
			const options = formField.options
				.map(
					(option) =>
						`<option${writeAttributes({ value: option.value })}>${escapeHtml(option.label)}</option>`,
				)
				.join("");
			return `<select${writeAttributes({ id })}><option value="">${escapeHtml(formField.placeholder ?? formField.label)}</option>${options}</select>`;
		}
		case "file":
			return `<input${writeAttributes({ id, type: "file", multiple: formField.maxFiles > 1 })}>`;
		default:
			return `<input${writeAttributes({
				id,
				type: formField.control,
				value: formField.defaultValue,
				placeholder: formField.placeholder,
			})}>`;
	}
};

/** Renders a field with editable label and help text. Hidden fields render only the input. */
const renderField = (
	formField: FormField,
	formKey: string,
	marks: PreviewForm["marks"],
): string => {
	const id = `${formKey}-${formField.name}`;
	const control = renderControl(formField, id);
	if (formField.control === "hidden") return control;

	const wrapper = writeAttributes({
		"data-field": true,
		"data-width": formField.width,
		...marks.field(formField),
	});
	const label = `<span${writeAttributes(marks.label(formField))}>${escapeHtml(formField.label)}</span>${formField.required ? ' <span aria-hidden="true">*</span>' : ""}`;
	const help = formField.help
		? `<p${writeAttributes({ "data-help": true, ...marks.help(formField) })}>${escapeHtml(formField.help)}</p>`
		: "";

	switch (formField.control) {
		case "checkbox":
			return `<div${wrapper}><label${writeAttributes({ for: id })}>${control} ${label}</label>${help}</div>`;
		case "radio":
		case "checkboxes":
			return `<fieldset${wrapper}><legend>${label}</legend>${control}${help}</fieldset>`;
		default:
			return `<div${wrapper}><label${writeAttributes({ for: id })}>${label}</label>${control}${help}</div>`;
	}
};

/** Renders the builder form grid with markers for selecting, editing and moving fields. */
const renderPreviewForm = ({ form, marks }: PreviewForm): string =>
	`<form${writeAttributes({ method: "post", action: "" })}><div data-fields>${form.fields
		.map((formField) => renderField(formField, form.key, marks))
		.join(
			"",
		)}</div><button${writeAttributes({ type: "submit", ...marks.submit })}>${escapeHtml(form.submitLabel)}</button></form>`;

export default renderPreviewForm;
