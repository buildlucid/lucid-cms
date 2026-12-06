import { LucidError } from "@lucidcms/core";
import { formDefaults, keyPattern, PLUGIN_KEY } from "../../constants.js";
import isFieldKey from "../../shared/is-field-key.js";
import isRecord from "../../shared/is-record.js";
import isSafeRedirect from "../../shared/is-safe-redirect.js";
import type {
	FormDefinition,
	FormFieldTypeDefinition,
	FormSettings,
	LocalizedText,
} from "../../types.js";
import checkFieldSettings from "./check-field-settings.js";
import localizeEmails from "./localize-emails.js";
import localizeText, { type FormLocale } from "./localize-text.js";
import resolveField from "./resolve-field.js";

/** A text option given in code, which may be a string per locale. */
const isLocalizedText = (value: unknown): value is LocalizedText =>
	typeof value === "string" ||
	(isRecord(value) &&
		Object.values(value).every((text) => typeof text === "string"));

const localizeOptional = (value: unknown, locale: FormLocale): unknown =>
	isLocalizedText(value) ? localizeText(value, locale) : value;

/** Picks the labels of a choice field's options in the locale. */
const localizeOptions = (value: unknown, locale: FormLocale): unknown =>
	Array.isArray(value)
		? value.map((option) =>
				isRecord(option)
					? { ...option, label: localizeOptional(option.label, locale) }
					: option,
			)
		: value;

/**
 * Validates a code-defined form, applies defaults and localizes its text. Rejects invalid or
 * duplicate keys, unknown field types and unsatisfiable settings.
 */
const resolveCodeForm = (
	definition: FormDefinition,
	props: {
		fieldTypes: Map<string, FormFieldTypeDefinition>;
		/** The plugin's retention, for forms without their own. */
		retentionDays: number | null;
		/** Whether the project has the submissions collection. */
		stores: boolean;
		locale: FormLocale;
	},
): FormSettings => {
	if (!keyPattern.test(definition.key)) {
		throw new LucidError({
			scope: PLUGIN_KEY,
			message: `Form key '${definition.key}' must start with a letter and hold only letters, numbers, hyphens and underscores.`,
		});
	}

	const keys = new Set<string>();
	const fields = definition.fields.map((input) => {
		const type = props.fieldTypes.get(input.type);
		if (!type) {
			throw new LucidError({
				scope: PLUGIN_KEY,
				message: `Form '${definition.key}' uses field type '${input.type}', which isn't a built-in type or one of the plugin's fieldTypes.`,
			});
		}
		if (!isFieldKey(input.key)) {
			throw new LucidError({
				scope: PLUGIN_KEY,
				message: `Field key '${input.key}' on form '${definition.key}' must start with a letter, hold only letters, numbers, hyphens and underscores, and not be a property every object has, such as 'constructor'.`,
			});
		}
		if (keys.has(input.key)) {
			throw new LucidError({
				scope: PLUGIN_KEY,
				message: `Form '${definition.key}' has more than one field with the key '${input.key}'.`,
			});
		}
		keys.add(input.key);

		const invalid = checkFieldSettings(type.control, input.options ?? {});
		if (invalid !== null) {
			throw new LucidError({
				scope: PLUGIN_KEY,
				message:
					invalid === "max"
						? `Field '${input.key}' on form '${definition.key}' has a 'min' above its 'max'.`
						: `Field '${input.key}' on form '${definition.key}' has more than one option with the same value.`,
			});
		}

		const {
			label,
			required,
			width,
			description,
			placeholder,
			default: defaultValue,
			...settings
		} = input.options ?? {};
		return resolveField(type, {
			key: input.key,
			label: localizeOptional(label, props.locale),
			required,
			width,
			description: localizeOptional(description, props.locale),
			placeholder: localizeOptional(placeholder, props.locale),
			default: defaultValue,
			settings:
				settings.options === undefined
					? settings
					: {
							...settings,
							options: localizeOptions(settings.options, props.locale),
						},
		});
	});

	if (
		definition.confirmation?.type === "redirect" &&
		!isSafeRedirect(definition.confirmation.url)
	) {
		throw new LucidError({
			scope: PLUGIN_KEY,
			message: `Form '${definition.key}' redirects to '${definition.confirmation.url}'. Use a path beginning with a slash, or a full address beginning with http:// or https://.`,
		});
	}

	const { retentionDays } = definition;
	if (
		retentionDays !== undefined &&
		retentionDays !== false &&
		!(Number.isInteger(retentionDays) && retentionDays > 0)
	) {
		throw new LucidError({
			scope: PLUGIN_KEY,
			message: `Form '${definition.key}' keeps submissions for '${retentionDays}' days. Use a whole number of days above zero, or false to keep them.`,
		});
	}

	const store = definition.store ?? true;
	//* files are kept as media that belongs to the stored submission
	if (
		fields.some((field) => field.control === "file") &&
		!(store && props.stores)
	) {
		throw new LucidError({
			scope: PLUGIN_KEY,
			message: `Form '${definition.key}' takes files, so it must store its submissions. Remove 'store: false' and keep the plugin's 'submissions' on.`,
		});
	}

	return {
		key: definition.key,
		label: definition.label ?? definition.key,
		source: "code",
		fields,
		submitLabel:
			definition.submitLabel === undefined
				? formDefaults.submitLabel
				: localizeText(definition.submitLabel, props.locale),
		confirmation:
			definition.confirmation?.type === "redirect"
				? definition.confirmation
				: {
						type: "message",
						message:
							definition.confirmation === undefined
								? formDefaults.confirmationMessage
								: localizeText(definition.confirmation.message, props.locale),
					},
		environment: null,
		store,
		retentionDays:
			retentionDays === undefined ? props.retentionDays : retentionDays || null,
		notify: definition.notify ?? true,
		captcha: definition.captcha ?? true,
		honeypot: definition.honeypot ?? true,
		emails: localizeEmails(definition.emails ?? [], props.locale),
	};
};

export default resolveCodeForm;
