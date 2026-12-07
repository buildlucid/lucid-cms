import type z from "zod";
import tidyZodError from "../../../../utils/errors/tidy-zod-errors.js";
import { copy } from "../../../i18n/index.js";
import type { CustomFieldValidateResponse } from "../types.js";

/**
 * Checks a value against the Zod schema a field type builds for its own values, and returns one
 * failure message. Schemas from a field's `validation.schema` go through `validateFieldSchema`.
 */
const validateValueSchema = (
	value: unknown,
	schema: z.ZodType,
): CustomFieldValidateResponse => {
	const response = schema.safeParse(value);
	if (response.success) {
		return {
			valid: true,
		};
	}

	//* Zod's pretty errors span lines, with each path indented under its message
	const message = tidyZodError(response.error)
		.replace(/\n/g, " ")
		.trim()
		.replaceAll("   →", " →");

	return {
		valid: false,
		message: copy.literal(message),
	};
};

export default validateValueSchema;
