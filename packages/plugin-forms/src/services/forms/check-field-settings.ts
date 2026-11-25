import readNumber from "../../shared/read-number.js";
import readOptions from "../../shared/read-options.js";
import type { FormFieldControl, FormFieldSettings } from "../../types.js";

/** Controls drawn as a list of choices, which answers are checked against. */
const choiceControls: FormFieldControl[] = ["select", "radio", "checkboxes"];

/**
 * Returns `max` for an inverted number range, `options` for duplicate choice values, or null.
 * Other controls may interpret these settings differently.
 */
const checkFieldSettings = (
	control: FormFieldControl,
	settings: FormFieldSettings,
): "max" | "options" | null => {
	if (control === "number") {
		const min = readNumber(settings, "min");
		const max = readNumber(settings, "max");
		if (min !== undefined && max !== undefined && min > max) return "max";
	}
	if (choiceControls.includes(control)) {
		const values = readOptions(settings).map((option) => option.value);
		if (new Set(values).size !== values.length) return "options";
	}

	return null;
};

export default checkFieldSettings;
