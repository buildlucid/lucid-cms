import { validateSchema } from "@lucidcms/core";
import type {
	FormSettings,
	FormFieldTypeDefinition,
	FormValues,
} from "../../types.js";
import isEmpty from "./is-empty.js";
import issueCode from "./issue-code.js";
import type { FieldErrors } from "./types.js";

const REQUIRED = "This field is required.";

/**
 * Validates supplied answers with each field's schema. Missing answers fail when required,
 * otherwise become null. Drops unknown fields; validates files separately.
 */
const validateValues = async (
	form: FormSettings,
	fieldTypes: Map<string, FormFieldTypeDefinition>,
	input: Record<string, unknown>,
): Promise<{ values: FormValues; errors: FieldErrors }> => {
	const values: FormValues = {};
	const errors: FieldErrors = {};

	for (const formField of form.fields) {
		const type = fieldTypes.get(formField.type);
		if (!type || type.control === "file") continue;

		const raw = input[formField.key];
		if (isEmpty(raw)) {
			if (formField.required) {
				errors[formField.key] = { code: "required", message: REQUIRED };
			} else {
				values[formField.key] = null;
			}
			continue;
		}

		const parsed = await validateSchema(type.schema(formField), raw);
		if (parsed.issues) {
			const issue = parsed.issues[0];
			errors[formField.key] = {
				code: issueCode(issue),
				message: issue?.message ?? "Check this answer.",
			};
			continue;
		}
		//* an unticked box can still be posted, as false
		if (
			formField.required &&
			(parsed.value === false || isEmpty(parsed.value))
		) {
			errors[formField.key] = { code: "required", message: REQUIRED };
			continue;
		}

		values[formField.key] = parsed.value;
	}

	return { values, errors };
};

export default validateValues;
